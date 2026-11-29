plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "app.butter.host"
    compileSdk = 34
    defaultConfig {
        applicationId = "app.butter.host"
        minSdk = 26
        targetSdk = 28   // 28 keeps the bundled server binary runnable; this is a sideloaded APK, not a Play Store app
        versionCode = 1
        versionName = "0.1"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }
    packaging { jniLibs { useLegacyPackaging = true } }
    buildTypes { release { isMinifyEnabled = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
