use clap::Parser;
use tauri::{Builder, Manager, State, Wry};
use tauri_plugin_updater::{Updater, UpdaterExt};
use tokio::sync::Mutex;

#[derive(Debug, Clone, Parser)]
pub struct Args {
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
            }));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_updater_endpoint,
            get_updater_pubkey,
            check_for_updates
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
    let state = state.lock().await;

    Ok(state
        .updater
        .check()
        .await
        .map_err(|e| e.to_string())?
        .map(|u| u.version))
}
