use clap::Parser;
use tauri::{AppHandle, Builder, Emitter, Manager, State, Wry};
use tauri_plugin_updater::{Update, Updater, UpdaterExt};
use tokio::sync::Mutex;

#[derive(Debug, Clone, Parser)]
pub struct Args {
    /// DO NOT USE: This is provided automatically when the app is opened with a stationary:// link
    deep_link: Option<String>,

    /// Override the updater endpoint
    #[arg(
        long,
        default_value = "https://github.com/TangledWiresOfficial/Stationary/releases/latest/download/latest.json"
    )]
    updater_endpoint: String,

    /// Override the updater public key
    #[arg(
        long,
        default_value = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEE4RTY4OTY1NDk4OUI3QzEKUldUQnQ0bEpaWW5tcU9KTUR5YVd4MVFlRm1kNlo3dVpGV3ZaR1o2RTJKM0RXMzRQemUycHZNTG4K"
    )]
    updater_pubkey: String,
}

pub struct AppData {
    args: Args,
    updater: Updater,
    // This is only populated after check_for_updates is called
    pending_update: Option<Update>,
}

pub fn init(builder: Builder<Wry>) -> Builder<Wry> {
    let args = Args::parse();

    return builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            use tauri::Manager;
            let _ = app
                .get_webview_window("main")
                .expect("no main window")
                .set_focus();
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            use tauri_plugin_deep_link::DeepLinkExt;
            app.deep_link().register("stationary")?;
            Ok(())
        })
        .setup(move |app| {
            app.manage(Mutex::new(AppData {
                args: args.clone(),
                updater: app
                    .updater_builder()
                    .endpoints(vec![url::Url::parse(&args.updater_endpoint)?])?
                    .pubkey(&args.updater_pubkey)
                    .build()?,
                pending_update: None,
            }));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_updater_endpoint,
            get_updater_pubkey,
            check_for_updates,
            perform_update
        ]);
}

#[tauri::command]
pub async fn get_updater_endpoint(state: State<'_, Mutex<AppData>>) -> Result<String, String> {
    let state = state.lock().await;

    Ok(state.args.updater_endpoint.clone())
}

#[tauri::command]
pub async fn get_updater_pubkey(state: State<'_, Mutex<AppData>>) -> Result<String, String> {
    let state = state.lock().await;

    Ok(state.args.updater_pubkey.clone())
}

#[tauri::command]
pub async fn check_for_updates(state: State<'_, Mutex<AppData>>) -> Result<Option<String>, String> {
    let mut state = state.lock().await;

    match state.updater.check().await.map_err(|e| e.to_string())? {
        Some(update) => {
            // We have to get the version out before setting pending_update (which moves `update`)
            // so that the compiler doesn't complain about use of a moved value
            let version = update.version.clone();
            state.pending_update = Some(update);
            Ok(Some(version))
        }
        None => Ok(None),
    }
}

#[tauri::command]
pub async fn perform_update(
    app: AppHandle,
    state: State<'_, Mutex<AppData>>,
) -> Result<(), String> {
    let state = state.lock().await;

    let mut downloaded = 0;

    match &state.pending_update {
        Some(update) => {
            update
                .download_and_install(
                    |chunk_length, content_length| {
                        downloaded += chunk_length;
                        println!(
                            "Update progress: {}/{}",
                            downloaded,
                            content_length
                                .map(|l| l.to_string())
                                .unwrap_or("???".to_string())
                        );
                    },
                    || {
                        let _ = app.emit("update-complete", ());
                    },
                )
                .await
                .map_err(|e| e.to_string())?;
            Ok(())
        }
        None => Err("No pending update".to_string()),
    }
}
