#[tauri::command]
fn cleanup_update_file(path: String) -> Result<(), String> {
    let p = std::path::PathBuf::from(&path);
    if p.exists() {
        std::fs::remove_file(&p).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn get_file_size(path: String) -> Result<u64, String> {
    let p = std::path::PathBuf::from(&path);
    let meta = std::fs::metadata(&p).map_err(|e| e.to_string())?;
    Ok(meta.len())
}

#[tauri::command]
fn get_app_platform() -> String {
    #[cfg(target_os = "android")]
    {
        return "android".to_string();
    }
    #[cfg(target_os = "windows")]
    {
        return "windows".to_string();
    }
    #[cfg(target_os = "linux")]
    {
        return "linux".to_string();
    }
    #[cfg(not(any(target_os = "android", target_os = "windows", target_os = "linux")))]
    {
        "unknown".to_string()
    }
}

#[tauri::command]
fn install_android_apk(
    _app: tauri::AppHandle,
    apk_path: String,
    expected_package_name: String,
    expected_sha256: String,
) -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JObject, JValue};

        let ctx = ndk_context::android_context();
        let vm = unsafe { jni::JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
        let mut env = vm.attach_current_thread().map_err(|e| e.to_string())?;
        let activity = unsafe { JObject::from_raw(ctx.context() as jni::sys::jobject) };
        let apk_path_j = env.new_string(&apk_path).map_err(|e| e.to_string())?;
        let expected_package_j = env
            .new_string(&expected_package_name)
            .map_err(|e| e.to_string())?;
        let expected_sha256_j = env
            .new_string(&expected_sha256)
            .map_err(|e| e.to_string())?;
        let result = env
            .call_static_method(
                "com/pixelcode/pixeltasks/UpdateInstaller",
                "installApk",
                "(Landroid/app/Activity;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                &[
                    JValue::Object(&activity),
                    JValue::Object(&apk_path_j),
                    JValue::Object(&expected_package_j),
                    JValue::Object(&expected_sha256_j),
                ],
            )
            .map_err(|e| e.to_string())?;
        let obj = result.l().map_err(|e| e.to_string())?;
        let out: String = env
            .get_string((&obj).into())
            .map_err(|e| e.to_string())?
            .into();
        if out == "ok" || out == "permission_required" || out == "permission_required_no_settings" {
            Ok(out)
        } else {
            Err(out)
        }
    }

    #[cfg(not(target_os = "android"))]
    {
        let _ = (apk_path, expected_package_name, expected_sha256);
        Err("APK install is only supported on Android".into())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    builder
        .invoke_handler(tauri::generate_handler![
            get_app_platform,
            install_android_apk,
            cleanup_update_file,
            get_file_size
        ])
        .run(tauri::generate_context!())
        .expect("error while running PixelTasks");
}
