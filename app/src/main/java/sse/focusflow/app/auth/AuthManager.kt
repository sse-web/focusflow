package sse.focusflow.app.auth

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.util.Base64
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import sse.focusflow.app.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import net.openid.appauth.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class Profile(val name: String, val email: String, val picture: String? = null)

/**
 * OpenID Connect sign-in against https://sse-account.vercel.app (authorization code + PKCE S256).
 * Endpoints are copied from the provider's /.well-known/openid-configuration.
 * Tokens are kept in EncryptedSharedPreferences. The client secret is NOT in the app: see token-proxy/.
 */
object AuthManager {
    private const val BASE = "https://sse-account.vercel.app/api/auth"
    private val REDIRECT: Uri = Uri.parse("sse.focusflow.app:/oauth2redirect")
    private val config = AuthorizationServiceConfiguration(
        Uri.parse("$BASE/oauth2/authorize"), Uri.parse(BuildConfig.TOKEN_PROXY_URL), null, // token calls go to our proxy, which holds the client secret
        Uri.parse("$BASE/oauth2/end-session")
    )

    val signedIn = MutableStateFlow(false)
    val profile = MutableStateFlow<Profile?>(null)
    val error = MutableStateFlow<String?>(null)
    private var auth = AuthState(config)
    private var prefs: SharedPreferences? = null

    fun isConfigured() = BuildConfig.SSE_CLIENT_ID.isNotBlank() && BuildConfig.TOKEN_PROXY_URL.isNotBlank()

    fun init(c: Context) {
        prefs = runCatching {
            EncryptedSharedPreferences.create(
                c, "auth", MasterKey.Builder(c).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrNull()
        prefs?.getString("state", null)?.let { s -> runCatching { auth = AuthState.jsonDeserialize(s) } }
        prefs?.getString("profile", null)?.let { s ->
            runCatching { JSONObject(s).let { profile.value = Profile(it.getString("name"), it.getString("email"), it.optString("picture").ifBlank { null }) } }
        }
        signedIn.value = auth.isAuthorized
    }

    private fun persist() {
        prefs?.edit()?.putString("state", auth.jsonSerializeString())?.apply()
    }

    fun authIntent(service: AuthorizationService): Intent = service.getAuthorizationRequestIntent(
        AuthorizationRequest.Builder(config, BuildConfig.SSE_CLIENT_ID, ResponseTypeValues.CODE, REDIRECT)
            .setScopes("openid", "profile", "email", "offline_access")
            .setPrompt("select_account")
            .build()
    )

    fun handle(data: Intent?, service: AuthorizationService) {
        val resp = data?.let { AuthorizationResponse.fromIntent(it) }
        val ex = data?.let { AuthorizationException.fromIntent(it) }
        if (resp == null) { error.value = ex?.errorDescription ?: ex?.error ?: "Sign-in cancelled"; return }
        val st = AuthState(resp, ex)
        // No secret here: the token proxy adds it server-side.
        service.performTokenRequest(resp.createTokenExchangeRequest(), NoClientAuthentication.INSTANCE) { tr, e2 ->
            st.update(tr, e2)
            if (tr == null) {
                error.value = (e2?.errorDescription ?: e2?.error ?: "Token exchange failed") +
                    ". Check the token proxy is deployed and the redirect sse.focusflow.app:/oauth2redirect is registered."
                return@performTokenRequest
            }
            auth = st; persist(); error.value = null; signedIn.value = st.isAuthorized
            loadProfile(service)
        }
    }

    /** Runs [block] with a valid access token, refreshing it first if needed. Use this for any future API calls. */
    fun withToken(service: AuthorizationService, block: (String) -> Unit) {
        auth.performActionWithFreshTokens(service) { access, _, ex ->
            persist()
            if (access != null) block(access) else { error.value = ex?.errorDescription ?: "Session expired"; if (ex != null) signOut() }
        }
    }

    private fun loadProfile(service: AuthorizationService) = withToken(service) { token ->
        Thread {
            val p = runCatching {
                val conn = URL("$BASE/oauth2/userinfo").openConnection() as HttpURLConnection
                conn.setRequestProperty("Authorization", "Bearer $token")
                conn.connectTimeout = 10_000; conn.readTimeout = 10_000
                parse(JSONObject(conn.inputStream.bufferedReader().readText()))
            }.getOrNull() ?: auth.idToken?.let { claims(it) }
            if (p != null) { profile.value = p; prefs?.edit()?.putString("profile", JSONObject().put("name", p.name).put("email", p.email).put("picture", p.picture ?: "").toString())?.apply() }
        }.start()
    }

    private fun parse(o: JSONObject) = Profile(
        o.optString("name").ifBlank { o.optString("given_name", "Student") }, o.optString("email"), o.optString("picture").ifBlank { null }
    )

    private fun claims(jwt: String): Profile? = runCatching {
        parse(JSONObject(String(Base64.decode(jwt.split('.')[1], Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP))))
    }.getOrNull()

    fun signOut() {
        auth = AuthState(config)
        prefs?.edit()?.clear()?.apply()
        profile.value = null; signedIn.value = false
    }
}
