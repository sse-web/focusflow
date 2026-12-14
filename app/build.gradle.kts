plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}
android {
    namespace = "sse.focusflow.app"
    compileSdk = 34
    defaultConfig {
        applicationId = "sse.focusflow.app"
        minSdk = 26
        targetSdk = 34
        versionCode = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionName = System.getenv("APP_VERSION") ?: "1.0.0"
        manifestPlaceholders["appAuthRedirectScheme"] = "sse.focusflow.app"
        buildConfigField("String", "TOKEN_PROXY_URL", "\"${providers.gradleProperty("TOKEN_PROXY_URL").getOrElse("")}\"")
        buildConfigField("String", "SSE_CLIENT_ID", "\"${providers.gradleProperty("SSE_CLIENT_ID").getOrElse("")}\"")
    }
    // Release signing comes from environment variables (set by the GitHub workflow from repository secrets).
    signingConfigs {
        create("release") {
            System.getenv("KEYSTORE_PATH")?.let { path ->
                storeFile = file(path)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KEY_ALIAS")
                keyPassword = System.getenv("KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            if (System.getenv("KEYSTORE_PATH") != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true; buildConfig = true }

    // lite: usage access + overlay (installs without Play Protect's accessibility block)
    // full: Accessibility service (adds YouTube Shorts detection)
    flavorDimensions += "mode"
    productFlavors {
        create("lite") { dimension = "mode"; buildConfigField("boolean", "FULL", "false") }
        create("full") { dimension = "mode"; buildConfigField("boolean", "FULL", "true") }
    }
}
dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.09.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.2")
    implementation("androidx.navigation:navigation-compose:2.8.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.6")
    implementation("net.openid:appauth:0.11.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")
}
