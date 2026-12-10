// The app is all front end: files are read and written through the fs plugin,
// the folder is picked with the dialog plugin, and the opener plugin shows it
// in the system file manager.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
