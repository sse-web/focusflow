package sse.focusflow.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sse.focusflow.app.auth.AuthManager
import net.openid.appauth.AuthorizationService

@Composable
fun AccountScreen(onBack: () -> Unit) {
    val ctx = LocalContext.current
    val service = remember { AuthorizationService(ctx) }
    DisposableEffect(Unit) { onDispose { service.dispose() } }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { AuthManager.handle(it.data, service) }
    val signedIn by AuthManager.signedIn.collectAsStateWithLifecycle()
    val profile by AuthManager.profile.collectAsStateWithLifecycle()
    val err by AuthManager.error.collectAsStateWithLifecycle()
    val sub = MaterialTheme.colorScheme.onSurfaceVariant

    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
            Text("Account", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        }
        if (signedIn) {
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Box(Modifier.size(52.dp).background(MaterialTheme.colorScheme.primary, CircleShape), contentAlignment = Alignment.Center) {
                        Text((profile?.name?.firstOrNull() ?: 'S').uppercase(), color = MaterialTheme.colorScheme.onPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    }
                    Column {
                        Text(profile?.name ?: "Signed in", fontWeight = FontWeight.SemiBold)
                        Text(profile?.email ?: "", color = sub, fontSize = 13.sp)
                    }
                }
            }
            Text("Signed in with SSE Account. Your tasks and sessions are still stored on this phone only.", color = sub, fontSize = 13.sp)
            OutlinedButton({ AuthManager.signOut() }) { Text("Sign out") }
        } else {
            Text("Sign in with your SSE Account to link FocusFlow to your profile. FocusFlow works without signing in.", color = sub)
            if (!AuthManager.isConfigured()) {
                Card(Modifier.fillMaxWidth()) {
                    Text("Sign-in isn’t set up yet. Set SSE_CLIENT_ID and TOKEN_PROXY_URL in gradle.properties and rebuild.", Modifier.padding(14.dp))
                }
            }
            Button({ AuthManager.error.value = null; launcher.launch(AuthManager.authIntent(service)) }, Modifier.fillMaxWidth(), enabled = AuthManager.isConfigured()) {
                Text("Sign in with SSE")
            }
            err?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 13.sp) }
        }
    }
}
