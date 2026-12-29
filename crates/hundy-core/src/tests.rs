use super::*;

// -- fixtures -----------------------------------------------------------

const MODERN_VDF: &str = r#"
"libraryfolders"
{
	"0"
	{
		"path"		"C:\\Program Files (x86)\\Steam"
		"label"		""
		"contentid"		"123456789"
		"totalsize"		"0"
		"apps"
		{
			"228980"		"12345"
		}
	}
	"1"
	{
		"path"		"D:\\SteamLibrary"
		"label"		"Games"
		"apps"
		{
			"1245620"		"67890"
		}
	}
}
"#;

const LEGACY_VDF: &str = r#"
"LibraryFolders"
{
	"TimeNextStatsReport"		"1700000000"
	"ContentStatsID"		"-123456789"
	"1"		"D:\\SteamLibrary"
	"2"		"E:\\More Games\\Steam"
}
"#;

fn acf(appid: u32, name: &str, installdir: &str) -> String {
    format!(
            "\"AppState\"\n{{\n\t\"appid\"\t\t\"{appid}\"\n\t\"name\"\t\t\"{name}\"\n\t\"installdir\"\t\t\"{installdir}\"\n}}\n"
        )
}

/// Unique temp directory for a test, removed on drop. Hand-rolled to
/// avoid a tempfile dev-dependency.
struct TempDir(PathBuf);

impl TempDir {
    fn new(test_name: &str) -> Self {
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let dir = std::env::temp_dir().join(format!(
            "hundy-core-test-{test_name}-{}-{}",
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir).expect("create temp dir");
        Self(dir)
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn write_file(path: &Path, contents: &str) {
    std::fs::create_dir_all(path.parent().expect("parent")).expect("create parent dirs");
    std::fs::write(path, contents).expect("write fixture file");
}

// -- cover_url ----------------------------------------------------------

#[test]
fn cover_url_uses_public_cdn() {
    // Current asset host: newer games' art exists only there.
    assert_eq!(
            cover_url(1245620),
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900.jpg"
        );
}

#[test]
fn store_items_url_batches_appids() {
    let url = store_items_url(&[3764200, 4824610]);
    assert!(url
        .starts_with("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json="));
    assert!(url.contains("%22appid%22%3A3764200"));
    assert!(url.contains("%22appid%22%3A4824610"));
    assert!(url.contains("include_assets"));
}

#[test]
fn parses_store_item_covers_with_hash_folders() {
    // Trimmed live GetItems shape (2026-12-22): Requiem and
    // Veronica, whose portrait art exists only under per-asset
    // hash folders.
    let body = r#"{"response":{"store_items":[
          {"appid":3764200,"assets":{
            "asset_url_format":"steam/apps/3764200/${FILENAME}?t=1797984636",
            "library_capsule":"ed3b2cae7d15f598f41006f5f1e605ec5517b5e4/library_capsule.jpg",
            "library_capsule_2x":"ed3b2cae7d15f598f41006f5f1e605ec5517b5e4/library_capsule_2x.jpg",
            "main_capsule":"0731e32e73a1311c20a71199f4e4fd78ee9e9411/capsule_616x353.jpg",
            "library_hero_2x":"aabbccddeeff00112233445566778899aabbccdd/library_hero_2x.jpg",
            "hero_capsule":"11223344556677889900aabbccddeeff11223344/hero_capsule.jpg"}},
          {"appid":4824610,"assets":{
            "asset_url_format":"steam/apps/4824610/${FILENAME}?t=1796970339",
            "library_capsule":"249c95eeaf9a26ffc90b6a55f3eda7fc72b1545c/library_capsule.jpg"}},
          {"appid":999,"assets":{
            "asset_url_format":"steam/apps/3764200/${FILENAME}",
            "library_capsule":"../escape.jpg"}},
          {"appid":888}
        ]}}"#;
    let covers = parse_store_item_covers(body);
    assert_eq!(covers.len(), 2);
    assert_eq!(
            covers[&3764200][0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/ed3b2cae7d15f598f41006f5f1e605ec5517b5e4/library_capsule_2x.jpg?t=1797984636"
        );
    // Wide hero banners ride along for hero backgrounds,
    // after the portrait/main-capsule card art.
    assert!(covers[&3764200].iter().any(|u| u
        .ends_with("/aabbccddeeff00112233445566778899aabbccdd/library_hero_2x.jpg?t=1797984636")));
    assert!(covers[&3764200]
        .iter()
        .any(|u| u
            .ends_with("/11223344556677889900aabbccddeeff11223344/hero_capsule.jpg?t=1797984636")));
    assert_eq!(
            covers[&4824610][0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4824610/249c95eeaf9a26ffc90b6a55f3eda7fc72b1545c/library_capsule.jpg?t=1796970339"
        );
    assert!(parse_store_item_covers("not json").is_empty());
    assert!(parse_store_item_covers("{}").is_empty());
}

#[test]
fn prepend_cover_candidates_exact_first_deduped() {
    let chain = vec!["guess.jpg".to_owned(), "exact.jpg".to_owned()];
    let (primary, merged) =
        prepend_cover_candidates(&chain, &["exact.jpg".to_owned(), "exact2.jpg".to_owned()]);
    assert_eq!(primary, "exact.jpg");
    assert_eq!(merged, vec!["exact.jpg", "exact2.jpg", "guess.jpg"]);
}

#[test]
fn local_library_cover_layouts() {
    // Canonical: appcache/librarycache/<appid>/library_600x900.jpg
    let tmp = TempDir::new("cover-canonical");
    let file = tmp
        .path()
        .join("appcache/librarycache/3764200/library_600x900.jpg");
    write_file(&file, "jpg");
    assert_eq!(local_library_cover(tmp.path(), 3764200), Some(file));
    assert_eq!(local_library_cover(tmp.path(), 4824610), None);

    // Hash subfolder: <appid>/<hash>/library_capsule_2x.jpg wins
    // over a plain capsule in another hash folder.
    let tmp = TempDir::new("cover-hash");
    let plain = tmp
        .path()
        .join("appcache/librarycache/3764200/aaaa/library_capsule.jpg");
    let retina = tmp
        .path()
        .join("appcache/librarycache/3764200/bbbb/library_capsule_2x.jpg");
    write_file(&plain, "jpg");
    write_file(&retina, "jpg");
    assert_eq!(local_library_cover(tmp.path(), 3764200), Some(retina));

    // Legacy flat: <appid>_library_600x900.jpg in the cache root.
    let tmp = TempDir::new("cover-flat");
    let file = tmp
        .path()
        .join("appcache/librarycache/3764200_library_600x900.jpg");
    write_file(&file, "jpg");
    assert_eq!(local_library_cover(tmp.path(), 3764200), Some(file));
}

// -- libraryfolders.vdf -------------------------------------------------

#[test]
fn parses_modern_library_folders() {
    assert_eq!(
        parse_library_folders(MODERN_VDF),
        vec![
            r"C:\Program Files (x86)\Steam".to_owned(),
            r"D:\SteamLibrary".to_owned(),
        ]
    );
}

#[test]
fn parses_legacy_library_folders_ignoring_metadata() {
    assert_eq!(
        parse_library_folders(LEGACY_VDF),
        vec![
            r"D:\SteamLibrary".to_owned(),
            r"E:\More Games\Steam".to_owned(),
        ]
    );
}

#[test]
fn library_folders_garbage_yields_empty() {
    assert!(parse_library_folders("").is_empty());
    assert!(parse_library_folders("not keyvalues at all {{{").is_empty());
    assert!(parse_library_folders(r#""libraryfolders" { "0" { "label" "x" } }"#).is_empty());
}

// -- appmanifest ---------------------------------------------------------

#[test]
fn parses_app_manifest() {
    let manifest = acf(1245620, "ELDEN RING", "ELDEN RING");
    assert_eq!(
        parse_app_manifest(&manifest),
        Some((1245620, "ELDEN RING".to_owned(), "ELDEN RING".to_owned()))
    );
}

#[test]
fn app_manifest_missing_fields_is_none() {
    assert_eq!(parse_app_manifest(""), None);
    assert_eq!(
        parse_app_manifest(r#""AppState" { "appid" "not-a-number" "name" "X" "installdir" "X" }"#),
        None
    );
    // No appid anywhere and no filename fallback: unusable.
    assert_eq!(
        parse_app_manifest(r#""AppState" { "name" "X" "installdir" "X" }"#),
        None
    );
}

#[test]
fn app_manifest_name_falls_back_to_installdir() {
    // Missing name field entirely.
    assert_eq!(
        parse_app_manifest(r#""AppState" { "appid" "367520" "installdir" "Hollow Knight" }"#),
        Some((
            367520,
            "Hollow Knight".to_owned(),
            "Hollow Knight".to_owned()
        ))
    );
    // Empty name.
    assert_eq!(
        parse_app_manifest(
            r#""AppState" { "appid" "367520" "name" "" "installdir" "Hollow_Knight" }"#
        )
        .map(|(_, name, _)| name),
        Some("Hollow Knight".to_owned())
    );
    // Numeric / appid-style placeholder names never reach the UI.
    for placeholder in ["367520", "app_367520", "appid 367520", "  "] {
        let manifest = format!(
            r#""AppState" {{ "appid" "367520" "name" "{placeholder}" "installdir" "Hollow Knight" }}"#
        );
        assert_eq!(
            parse_app_manifest(&manifest).map(|(_, name, _)| name),
            Some("Hollow Knight".to_owned()),
            "placeholder {placeholder:?} should fall back"
        );
    }
    // Missing installdir falls back to the resolved name.
    assert_eq!(
        parse_app_manifest(r#""AppState" { "appid" "570" "name" "Dota 2" }"#),
        Some((570, "Dota 2".to_owned(), "Dota 2".to_owned()))
    );
    // Nothing human at all: generic label, never the raw appid.
    assert_eq!(
        parse_app_manifest(r#""AppState" { "appid" "570" "name" "570" "installdir" "570" }"#)
            .map(|(_, name, _)| name),
        Some("Untitled game".to_owned())
    );
    // Neither name nor installdir: not a game, skipped entirely.
    assert_eq!(parse_app_manifest(r#""AppState" { "appid" "570" }"#), None);
}

#[test]
fn app_manifest_appid_falls_back_to_filename() {
    let manifest = r#""AppState" { "name" "Hollow Knight" "installdir" "Hollow Knight" }"#;
    assert_eq!(
        parse_app_manifest_with_fallback(manifest, Some(367520)).map(|(appid, _, _)| appid),
        Some(367520)
    );
    // A parseable body appid wins over the filename.
    assert_eq!(
        parse_app_manifest_with_fallback(&acf(570, "Dota 2", "dota 2 beta"), Some(367520))
            .map(|(appid, _, _)| appid),
        Some(570)
    );
}

#[test]
fn app_manifest_with_bom_parses() {
    let manifest = format!("\u{feff}{}", acf(570, "Dota 2", "dota 2 beta"));
    assert_eq!(
        parse_app_manifest(&manifest),
        Some((570, "Dota 2".to_owned(), "dota 2 beta".to_owned()))
    );
}

#[test]
fn clean_install_dir_makes_human_titles() {
    assert_eq!(clean_install_dir("Hollow_Knight"), "Hollow Knight");
    assert_eq!(clean_install_dir("ELDEN RING"), "ELDEN RING");
    assert_eq!(clean_install_dir("dota 2 beta"), "dota 2 beta");
    assert_eq!(clean_install_dir("Some-Game_v2"), "Some Game");
    assert_eq!(clean_install_dir("  Spaced   Out  "), "Spaced Out");
}

#[test]
fn cover_urls_chain_is_ordered_best_first() {
    // Per file, current host before legacy host, so a portrait
    // capsule on either host beats landscape art on the other.
    let urls = cover_urls(570);
    assert_eq!(urls.len(), 10);
    assert_eq!(
            urls[0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/570/library_600x900_2x.jpg"
        );
    assert_eq!(
        urls[1],
        "https://cdn.cloudflare.steamstatic.com/steam/apps/570/library_600x900_2x.jpg"
    );
    assert!(urls[2].ends_with("/570/library_600x900.jpg"));
    assert!(urls[2].contains("store_item_assets"));
    assert!(urls[3].ends_with("/570/library_600x900.jpg"));
    assert!(urls[3].contains("cdn.cloudflare"));
    assert!(urls[4].ends_with("/570/header.jpg"));
    assert!(urls[6].ends_with("/570/capsule_616x353.jpg"));
    assert!(urls[8].ends_with("/570/capsule_231x87.jpg"));
    assert_eq!(cover_url(570), urls[2]);
}

#[test]
fn cover_urls_new_game_only_on_current_host() {
    // Canonical chain shape only; hash-folder games like Requiem
    // resolve through the exact payload URL instead (store_cover).
    let urls = cover_urls(3764200);
    assert_eq!(
            urls[0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/library_600x900_2x.jpg"
        );
    assert_eq!(
            cover_url(3764200),
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/library_600x900.jpg"
        );
    assert!(urls.iter().any(|url| url
            == "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/capsule_231x87.jpg"));
}

// -- scan_steam_libraries ------------------------------------------------

#[test]
fn scans_libraries_dedupes_and_sorts() {
    let tmp = TempDir::new("scan");
    let root = tmp.path().join("Steam");
    let second_library = tmp.path().join("SteamLibrary");

    // Modern vdf pointing at root itself plus a second library. Paths
    // are written with escaped backslashes, as Steam writes them.
    let escape = |p: &Path| p.to_string_lossy().replace('\\', "\\\\");
    let vdf = format!(
        "\"libraryfolders\"\n{{\n\"0\" {{ \"path\" \"{}\" }}\n\"1\" {{ \"path\" \"{}\" }}\n}}\n",
        escape(&root),
        escape(&second_library)
    );
    write_file(&root.join("steamapps/libraryfolders.vdf"), &vdf);

    write_file(
        &root.join("steamapps/appmanifest_1245620.acf"),
        &acf(1245620, "ELDEN RING", "ELDEN RING"),
    );
    write_file(
        &root.join("steamapps/appmanifest_570.acf"),
        &acf(570, "Dota 2", "dota 2 beta"),
    );
    // Duplicate appid in the second library must be deduplicated.
    write_file(
        &second_library.join("steamapps/appmanifest_570.acf"),
        &acf(570, "Dota 2 (copy)", "dota 2 beta"),
    );
    write_file(
        &second_library.join("steamapps/appmanifest_367520.acf"),
        &acf(367520, "Hollow Knight", "Hollow Knight"),
    );
    // Placeholder name + legacy-encoded bytes: the game must still
    // appear, named after its install directory.
    let mut legacy = acf(228980, "228980", "Steamworks Shared").into_bytes();
    legacy.extend_from_slice(&[0xe9]); // stray Latin-1 byte, invalid UTF-8
    let legacy_path = root.join("steamapps/appmanifest_228980.acf");
    std::fs::create_dir_all(legacy_path.parent().expect("parent")).expect("create parent dirs");
    std::fs::write(&legacy_path, legacy).expect("write legacy manifest");
    // Junk that must be skipped, not fatal.
    write_file(&root.join("steamapps/appmanifest_999.acf"), "garbage {{{");
    write_file(
        &root.join("steamapps/not_a_manifest.acf"),
        &acf(1, "Nope", "Nope"),
    );

    let games = scan_steam_libraries(&root);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(
        names,
        vec!["Dota 2", "ELDEN RING", "Hollow Knight", "Steamworks Shared"]
    );

    let elden = &games[1];
    assert_eq!(elden.appid, 1245620);
    assert_eq!(
        PathBuf::from(&elden.install_dir),
        root.join("steamapps/common/ELDEN RING")
    );
    assert_eq!(PathBuf::from(&elden.library_path), root);
    assert_eq!(elden.cover_url, cover_url(1245620));

    let hollow = &games[2];
    assert_eq!(PathBuf::from(&hollow.library_path), second_library);
}

#[test]
fn scan_without_vdf_or_root_is_empty_not_panic() {
    let tmp = TempDir::new("scan-empty");
    assert!(scan_steam_libraries(tmp.path()).is_empty());
    assert!(scan_steam_libraries(&tmp.path().join("does-not-exist")).is_empty());
}

#[test]
fn default_roots_are_plausible() {
    // Just exercise the cfg branches; exact values are platform-specific.
    for root in default_steam_roots() {
        assert!(root.to_string_lossy().to_lowercase().contains("steam"));
    }
}

// -- rating --------------------------------------------------------------

#[test]
fn rating_validation_and_rounding() {
    assert_eq!(validate_rating(0.0), Ok(0.0));
    assert_eq!(validate_rating(10.0), Ok(10.0));
    assert_eq!(validate_rating(8.5), Ok(8.5));
    assert_eq!(validate_rating(8.54), Ok(8.5));
    assert_eq!(validate_rating(8.56), Ok(8.6));
    assert_eq!(validate_rating(9.96), Ok(10.0));
    assert!(validate_rating(-0.1).is_err());
    assert!(validate_rating(10.1).is_err());
    assert!(validate_rating(f32::NAN).is_err());
    assert!(validate_rating(f32::INFINITY).is_err());
    assert!(validate_rating(f32::NEG_INFINITY).is_err());
}

// -- diary ---------------------------------------------------------------

fn entry(game_name: &str, rating: f32, finished_at: &str) -> DiaryEntry {
    DiaryEntry {
        id: String::new(),
        game_name: game_name.to_owned(),
        appid: Some(367520),
        cover_url: Some(cover_url(367520)),
        banner_url: None,
        rating,
        review: "Great.".to_owned(),
        clip_path: None,
        screenshot_path: None,
        finished_at: finished_at.to_owned(),
        status: EntryStatus::Ready,
        status_message: None,
        replay: false,
        favorite: false,
        favorite_position: None,
        hours_played: None,
        lists: Vec::new(),
        updated_at: String::new(),
        deleted_at: None,
        platform: None,
        external_media_url: None,
        igdb_id: None,
    }
}

#[test]
fn old_entry_without_screenshot_path_loads() {
    let json = r#"{"id":"1","game_name":"Hades","appid":1145360,
            "cover_url":null,"rating":9.0,"review":"","clip_path":null,
            "finished_at":"2026-01-01"}"#;
    let entry: DiaryEntry = serde_json::from_str(json).expect("old entry parses");
    assert_eq!(entry.screenshot_path, None);
}

#[test]
fn diary_roundtrip_order_and_remove() {
    let tmp = TempDir::new("diary");
    let path = tmp.path().join("nested/diary.json");

    let mut store = DiaryStore::open(&path).expect("open fresh diary");
    assert!(store.entries().is_empty());

    let older = store
        .add(entry("Hollow Knight", 9.96, "2026-12-20"))
        .expect("add older");
    assert!(!older.id.is_empty(), "id is generated when empty");
    assert_eq!(older.rating, 10.0, "rating stored rounded");

    let newer = store
        .add(entry("ELDEN RING", 8.5, "2026-12-22"))
        .expect("add newer");
    assert_ne!(older.id, newer.id, "generated ids are unique");

    // Most recent first, regardless of insertion order.
    let names: Vec<String> = store.entries().into_iter().map(|e| e.game_name).collect();
    assert_eq!(names, vec!["ELDEN RING", "Hollow Knight"]);

    // Reopening reads back exactly what was persisted.
    let mut reopened = DiaryStore::open(&path).expect("reopen diary");
    assert_eq!(reopened.entries(), store.entries());

    assert!(reopened.remove(&newer.id).expect("remove existing"));
    assert!(!reopened.remove(&newer.id).expect("remove again"));
    assert!(!reopened.remove("no-such-id").expect("remove missing"));

    let after_remove = DiaryStore::open(&path).expect("reopen after remove");
    assert_eq!(after_remove.entries().len(), 1);
    assert_eq!(after_remove.entries()[0].id, older.id);
}

#[test]
fn diary_merge_remote_is_lww_and_keeps_local_clip() {
    let tmp = TempDir::new("diary-merge");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let mut local = entry("Hades", 9.0, "2026-12-20");
    local.clip_path = Some("C:/clips/hades.mp4".to_owned());
    let saved = store.add(local).expect("add");
    // Remote edit from another device, newer: wins on metadata,
    // local clip path survives.
    let mut remote = saved.clone();
    remote.review = "Edited on the notebook.".to_owned();
    remote.clip_path = None;
    remote.updated_at = "2999-01-01T00:00:00Z".to_owned();
    assert_eq!(store.merge_remote(vec![remote]).expect("merge"), 1);
    let merged = &store.entries()[0];
    assert_eq!(merged.review, "Edited on the notebook.");
    assert_eq!(merged.clip_path.as_deref(), Some("C:/clips/hades.mp4"));
    // Older remote row changes nothing.
    let mut stale = saved.clone();
    stale.review = "Stale.".to_owned();
    stale.updated_at = "2000-01-01T00:00:00Z".to_owned();
    assert_eq!(store.merge_remote(vec![stale]).expect("merge stale"), 0);
    // Remote tombstone hides the entry but keeps the row.
    let mut gone = saved.clone();
    gone.updated_at = "2999-01-02T00:00:00Z".to_owned();
    gone.deleted_at = Some("2999-01-02T00:00:00Z".to_owned());
    assert_eq!(store.merge_remote(vec![gone]).expect("merge tombstone"), 1);
    assert!(store.entries().is_empty());
    assert_eq!(store.all_entries().len(), 1);
}

#[test]
fn diary_rejects_bad_rating_and_corrupt_file() {
    let tmp = TempDir::new("diary-bad");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    assert!(store.add(entry("Too Good", 10.5, "2026-12-22")).is_err());
    assert!(store.entries().is_empty(), "rejected entry is not stored");

    write_file(&path, "{ this is not json");
    assert!(DiaryStore::open(&path).is_err());
}

#[test]
fn diary_entry_processing_lifecycle() {
    let tmp = TempDir::new("diary-processing");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");

    // Background save inserts immediately as processing, with
    // the original clip attached.
    let mut pending = entry("White Knuckle", 9.7, "2026-12-22");
    pending.clip_path = Some("Videos/Hundy/clip-original.mp4".to_owned());
    pending.status = EntryStatus::Processing;
    let pending = store.add(pending).expect("add processing entry");
    assert_eq!(pending.status, EntryStatus::Processing);

    // The state survives a restart (it is persisted, not memory).
    let reopened = DiaryStore::open(&path).expect("reopen");
    assert_eq!(reopened.entries()[0].status, EntryStatus::Processing);
    assert_eq!(
        reopened.entries()[0].clip_path.as_deref(),
        Some("Videos/Hundy/clip-original.mp4")
    );

    // Worker finishes: ready with the processed clip.
    let done = store
        .update_clip_state(
            &pending.id,
            Some("Videos/Hundy/clip-card.mp4".to_owned()),
            EntryStatus::Ready,
            None,
        )
        .expect("update to ready")
        .expect("entry exists");
    assert_eq!(done.status, EntryStatus::Ready);
    assert_eq!(
        done.clip_path.as_deref(),
        Some("Videos/Hundy/clip-card.mp4")
    );
    assert_eq!(done.status_message, None);

    // Updating a deleted/missing entry is a no-op, not an error:
    // the job result is dropped.
    assert!(store
        .update_clip_state("no-such-id", None, EntryStatus::Ready, None)
        .expect("update missing")
        .is_none());
}

#[test]
fn diary_update_entry_persists_and_validates() {
    let tmp = TempDir::new("diary-update");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let mut original = entry("Hollow Knight", 8.0, "2026-12-20");
    original.clip_path = Some("Videos/Hundy/clip-1.mp4".to_owned());
    original.status = EntryStatus::Failed;
    original.status_message = Some("score card failed".to_owned());
    let original = store.add(original).expect("add");

    // Text-only edit preserves clip state; rating rounds to 1dp.
    let edited = store
        .update_entry(
            &original.id,
            9.96,
            "Better on reflection.".to_owned(),
            "2026-12-21".to_owned(),
            Some("Videos/Hundy/clip-1.mp4".to_owned()),
            Some("Videos/Hundy/shot-1.jpg".to_owned()),
            true,
            Some(42.26),
            vec![
                " Soulslikes  finished ".to_owned(),
                "soulslikes finished".to_owned(),
            ],
            None,
        )
        .expect("update")
        .expect("entry exists");
    assert_eq!(edited.rating, 10.0);
    assert_eq!(edited.review, "Better on reflection.");
    assert_eq!(edited.finished_at, "2026-12-21");
    assert_eq!(edited.status, EntryStatus::Failed);
    assert!(edited.replay);
    assert_eq!(edited.hours_played, Some(42.3));
    assert_eq!(edited.lists, vec!["Soulslikes finished".to_owned()]);
    assert_eq!(
        edited.screenshot_path.as_deref(),
        Some("Videos/Hundy/shot-1.jpg")
    );
    assert_eq!(edited.game_name, "Hollow Knight", "identity untouched");

    // Clearing the clip settles status back to ready.
    let cleared = store
        .update_entry(
            &original.id,
            9.5,
            "No clip anymore.".to_owned(),
            "2024-02-29".to_owned(),
            None,
            None,
            false,
            None,
            Vec::new(),
            None,
        )
        .expect("clear clip")
        .expect("entry exists");
    assert_eq!(cleared.clip_path, None);
    assert_eq!(cleared.screenshot_path, None);
    assert_eq!(cleared.status, EntryStatus::Ready);
    assert_eq!(cleared.status_message, None);

    // Persisted: reopening sees the edit, not the original.
    let reopened = DiaryStore::open(&path).expect("reopen");
    assert_eq!(reopened.entries(), vec![cleared]);

    // Missing id is a no-op None; bad rating/date are errors and
    // leave the stored entry untouched.
    assert!(store
        .update_entry(
            "no-such-id",
            5.0,
            String::new(),
            "2026-01-01".into(),
            None,
            None,
            false,
            None,
            Vec::new(),
            None
        )
        .expect("missing id")
        .is_none());
    assert!(store
        .update_entry(
            &original.id,
            10.5,
            String::new(),
            "2026-01-01".into(),
            None,
            None,
            false,
            None,
            Vec::new(),
            None
        )
        .is_err());
    assert!(store
        .update_entry(
            &original.id,
            5.0,
            String::new(),
            "2026-02-30".into(),
            None,
            None,
            false,
            None,
            Vec::new(),
            None
        )
        .is_err());
    assert_eq!(
        DiaryStore::open(&path).expect("reopen").entries()[0].rating,
        9.5
    );
}

#[test]
fn diary_update_entry_identity_swap_clear_and_preserve() {
    let tmp = TempDir::new("diary-update-identity");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let mut original = entry("Hollow Knight", 8.0, "2026-12-20");
    original.clip_path = Some("Videos/Hundy/clip-1.mp4".to_owned());
    original.status = EntryStatus::Failed;
    original.status_message = Some("score card failed".to_owned());
    original.updated_at = "2000-01-01T00:00:00Z".to_owned();
    let original = store.add(original).expect("add");
    let clip = Some("Videos/Hundy/clip-1.mp4".to_owned());

    // Full identity swap: every identity field is replaced,
    // the finish (rating/review/date/clip) is kept, the clip
    // state survives because the clip path is unchanged, and
    // updated_at is re-stamped.
    let swapped = store
        .update_entry(
            &original.id,
            8.0,
            "Great.".to_owned(),
            "2026-12-20".to_owned(),
            clip.clone(),
            None,
            false,
            None,
            Vec::new(),
            Some(EntryIdentity {
                game_name: "  Bloodborne  ".to_owned(),
                appid: Some(999_001),
                cover_url: Some("https://images.igdb.com/cover.jpg".to_owned()),
                banner_url: Some("https://images.igdb.com/banner.jpg".to_owned()),
                platform: Some("PlayStation 5".to_owned()),
                igdb_id: Some(7346),
                external_media_url: Some("https://youtu.be/abc123".to_owned()),
            }),
        )
        .expect("swap identity")
        .expect("entry exists");
    assert_eq!(swapped.game_name, "Bloodborne", "name trimmed");
    assert_eq!(swapped.appid, Some(999_001));
    assert_eq!(
        swapped.cover_url.as_deref(),
        Some("https://images.igdb.com/cover.jpg")
    );
    assert_eq!(
        swapped.banner_url.as_deref(),
        Some("https://images.igdb.com/banner.jpg")
    );
    assert_eq!(swapped.platform.as_deref(), Some("PlayStation 5"));
    assert_eq!(swapped.igdb_id, Some(7346));
    assert_eq!(
        swapped.external_media_url.as_deref(),
        Some("https://youtu.be/abc123")
    );
    assert_eq!(swapped.rating, 8.0);
    assert_eq!(swapped.review, "Great.");
    assert_eq!(swapped.finished_at, "2026-12-20");
    assert_eq!(swapped.clip_path, clip);
    assert_eq!(
        swapped.status,
        EntryStatus::Failed,
        "same clip keeps clip state"
    );
    assert_eq!(swapped.status_message.as_deref(), Some("score card failed"));
    assert!(
        swapped.updated_at > original.updated_at,
        "updated_at re-stamped"
    );
    assert_eq!(
        DiaryStore::open(&path).expect("reopen").entries(),
        vec![swapped.clone()]
    );

    // No identity block: the stored identity is preserved
    // exactly while the rest of the edit applies.
    let preserved = store
        .update_entry(
            &original.id,
            9.0,
            "Even better.".to_owned(),
            "2026-12-20".to_owned(),
            clip.clone(),
            None,
            false,
            None,
            Vec::new(),
            None,
        )
        .expect("edit without identity")
        .expect("entry exists");
    assert_eq!(preserved.game_name, "Bloodborne");
    assert_eq!(preserved.appid, Some(999_001));
    assert_eq!(preserved.igdb_id, Some(7346));
    assert_eq!(preserved.cover_url, swapped.cover_url);
    assert_eq!(preserved.banner_url, swapped.banner_url);
    assert_eq!(preserved.platform, swapped.platform);
    assert_eq!(preserved.external_media_url, swapped.external_media_url);
    assert_eq!(preserved.rating, 9.0);

    // Present identity with null fields clears them: moving
    // to a manual game must not keep the old ids/art attached.
    let manual = store
        .update_entry(
            &original.id,
            9.0,
            "Even better.".to_owned(),
            "2026-12-20".to_owned(),
            clip.clone(),
            None,
            false,
            None,
            Vec::new(),
            Some(EntryIdentity {
                game_name: "Some Obscure Cart".to_owned(),
                appid: None,
                cover_url: None,
                banner_url: None,
                platform: None,
                igdb_id: None,
                external_media_url: None,
            }),
        )
        .expect("clear identity to manual")
        .expect("entry exists");
    assert_eq!(manual.game_name, "Some Obscure Cart");
    assert_eq!(manual.appid, None);
    assert_eq!(manual.igdb_id, None);
    assert_eq!(manual.cover_url, None);
    assert_eq!(manual.banner_url, None);
    assert_eq!(manual.platform, None);
    assert_eq!(manual.external_media_url, None);
    assert_eq!(manual.clip_path, clip);
    assert_eq!(manual.status, EntryStatus::Failed);

    // Invalid identities are refused whole and leave the
    // stored entry untouched: blank name, zero ids, non-https
    // external media.
    let mut bad = |identity: EntryIdentity| {
        store.update_entry(
            &original.id,
            9.0,
            "Even better.".to_owned(),
            "2026-12-20".to_owned(),
            clip.clone(),
            None,
            false,
            None,
            Vec::new(),
            Some(identity),
        )
    };
    let base = EntryIdentity {
        game_name: "Valid Name".to_owned(),
        appid: None,
        cover_url: None,
        banner_url: None,
        platform: None,
        igdb_id: None,
        external_media_url: None,
    };
    assert!(bad(EntryIdentity {
        game_name: "   ".to_owned(),
        ..base.clone()
    })
    .is_err());
    assert!(bad(EntryIdentity {
        appid: Some(0),
        ..base.clone()
    })
    .is_err());
    assert!(bad(EntryIdentity {
        igdb_id: Some(0),
        ..base.clone()
    })
    .is_err());
    assert!(bad(EntryIdentity {
        external_media_url: Some("http://youtu.be/abc123".to_owned()),
        ..base
    })
    .is_err());
    assert_eq!(
        DiaryStore::open(&path).expect("reopen").entries(),
        vec![manual]
    );
}

#[test]
fn diary_update_entry_identity_rolls_back_on_save_error() {
    let tmp = TempDir::new("diary-update-identity-rollback");
    let dir = tmp.path().join("sub");
    let path = dir.join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let original = store.add(entry("Hades", 9.5, "2026-01-02")).expect("add");

    // Break persistence: the diary directory becomes a plain
    // file, so the next save cannot create/write inside it.
    std::fs::remove_dir_all(&dir).expect("remove diary dir");
    std::fs::write(&dir, "not a directory").expect("replace with file");

    let result = store.update_entry(
        &original.id,
        9.5,
        "Great.".to_owned(),
        "2026-01-02".to_owned(),
        None,
        None,
        false,
        None,
        Vec::new(),
        Some(EntryIdentity {
            game_name: "Hades II".to_owned(),
            appid: None,
            cover_url: None,
            banner_url: None,
            platform: None,
            igdb_id: None,
            external_media_url: None,
        }),
    );
    assert!(result.is_err(), "save failure surfaces as an error");
    let kept = &store.entries()[0];
    assert_eq!(kept.game_name, "Hades", "identity rolled back in memory");
    assert_eq!(kept.appid, original.appid);
    assert_eq!(kept.cover_url, original.cover_url);
    assert_eq!(kept.updated_at, original.updated_at);
}

#[test]
fn diary_old_json_without_new_fields_still_reads() {
    // Entries written before replay/favorite/hours/lists existed.
    let tmp = TempDir::new("diary-old");
    let path = tmp.path().join("diary.json");
    write_file(
        &path,
        r#"[{"id":"a1","game_name":"Hades","appid":1145360,
            "cover_url":null,"rating":9.5,"review":"","clip_path":null,
            "finished_at":"2026-01-02"}]"#,
    );
    let store = DiaryStore::open(&path).expect("open old diary");
    let e = &store.entries()[0];
    assert!(!e.replay && !e.favorite);
    assert_eq!(e.hours_played, None);
    assert!(e.lists.is_empty());
    assert_eq!(e.status, EntryStatus::Ready);
}

#[test]
fn diary_top_ten_favorites_cap() {
    let tmp = TempDir::new("diary-fav");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let mut ids = Vec::new();
    for i in 0..11 {
        ids.push(
            store
                .add(entry(&format!("Game {i}"), 9.0, "2026-01-01"))
                .expect("add")
                .id,
        );
    }
    for id in &ids[..10] {
        assert!(
            store
                .set_favorite(id, true)
                .expect("pin")
                .expect("exists")
                .favorite
        );
    }
    // Eleventh distinct pin refused; re-pin is fine; unpin frees a slot.
    assert!(store.set_favorite(&ids[10], true).is_err());
    assert!(store.set_favorite(&ids[0], true).expect("re-pin").is_some());
    assert!(store.set_favorite("nope", true).expect("missing").is_none());
    store.set_favorite(&ids[0], false).expect("unpin");
    assert!(store
        .set_favorite(&ids[10], true)
        .expect("pin after unpin")
        .is_some());
    assert_eq!(
        DiaryStore::open(&path)
            .expect("reopen")
            .entries()
            .iter()
            .filter(|e| e.favorite)
            .count(),
        10
    );
}

#[test]
fn diary_favorites_reorder_persists_rank() {
    let tmp = TempDir::new("diary-fav-order");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");
    let mut ids = Vec::new();
    for i in 0..3 {
        ids.push(
            store
                .add(entry(&format!("Game {i}"), 9.0, "2026-01-01"))
                .expect("add")
                .id,
        );
    }
    for id in &ids {
        store.set_favorite(id, true).expect("pin");
    }
    let order = vec![ids[2].clone(), ids[0].clone(), ids[1].clone()];
    let ranked = store.reorder_favorites(&order).expect("reorder");
    assert_eq!(
        ranked
            .iter()
            .map(|e| e.favorite_position)
            .collect::<Vec<_>>(),
        vec![Some(0), Some(1), Some(2)]
    );
    // Partial or duplicated orders are refused whole.
    assert!(store.reorder_favorites(&ids[..2]).is_err());
    assert!(store
        .reorder_favorites(&[ids[0].clone(), ids[0].clone(), ids[1].clone()])
        .is_err());
    let reopened = DiaryStore::open(&path).expect("reopen");
    let mut favorites: Vec<_> = reopened
        .entries()
        .into_iter()
        .filter(|e| e.favorite)
        .collect();
    favorites.sort_by_key(|e| e.favorite_position);
    assert_eq!(
        favorites.iter().map(|e| e.id.clone()).collect::<Vec<_>>(),
        order
    );
    // Unpinning closes the gap; a new pin appends at the end.
    store.set_favorite(&ids[2], false).expect("unpin");
    let extra = store
        .add(entry("Extra", 9.0, "2026-01-02"))
        .expect("add")
        .id;
    let pinned = store
        .set_favorite(&extra, true)
        .expect("pin")
        .expect("exists");
    assert_eq!(pinned.favorite_position, Some(2));
}

#[test]
fn hours_and_lists_validation() {
    assert_eq!(validate_hours(None), Ok(None));
    assert_eq!(validate_hours(Some(12.34)), Ok(Some(12.3)));
    assert!(validate_hours(Some(0.0)).is_err());
    assert!(validate_hours(Some(-1.0)).is_err());
    assert!(validate_hours(Some(f32::NAN)).is_err());
    assert_eq!(
        sanitize_lists(&["  For   2027 ".into(), "for 2027".into(), "".into()]),
        vec!["For 2027".to_owned()]
    );
}

#[test]
fn shelf_status_moves_and_old_json_defaults_to_want() {
    let tmp = TempDir::new("shelf");
    let path = tmp.path().join("wishlist.json");
    write_file(
        &path,
        r#"[{"id":"w1","game_name":"Hades","appid":1145360,
            "cover_url":null,"added_at":"2026-01-01"}]"#,
    );
    let mut store = WishlistStore::open(&path).expect("open old wishlist");
    assert_eq!(store.entries()[0].shelf_status, ShelfStatus::Want);
    let moved = store
        .set_shelf_status("w1", ShelfStatus::Playing, "2026-01-03")
        .expect("move")
        .expect("exists");
    assert_eq!(moved.shelf_status, ShelfStatus::Playing);
    assert_eq!(moved.updated_at, "2026-01-03");
    assert!(store
        .set_shelf_status("nope", ShelfStatus::Abandoned, "2026-01-03")
        .expect("missing")
        .is_none());
    // Remove + revive resets to Want.
    assert!(store.remove("w1", "2026-01-04").expect("remove"));
    let revived = store
        .add(wishlist_entry("Hades", Some(1145360), "2026-01-05"))
        .expect("revive");
    assert!(revived.revived);
    assert_eq!(revived.entry.shelf_status, ShelfStatus::Want);
}

#[test]
fn validate_finished_on_calendar_and_datetime() {
    assert_eq!(validate_finished_on("2026-12-22").unwrap(), "2026-12-22");
    assert_eq!(validate_finished_on(" 2024-02-29 ").unwrap(), "2024-02-29");
    assert!(
        validate_finished_on("2023-02-29").is_err(),
        "not a leap year"
    );
    assert!(validate_finished_on("2026-13-01").is_err());
    assert!(validate_finished_on("2026-00-10").is_err());
    assert!(validate_finished_on("2026-12-00").is_err());
    assert!(validate_finished_on("22/12/2026").is_err());
    assert!(validate_finished_on("").is_err());
    assert!(validate_finished_on("2026-12-22T25:00:00Z").is_err());
    assert_eq!(
        validate_finished_on("2026-12-22T23:59:59.123Z").unwrap(),
        "2026-12-22T23:59:59.123Z"
    );
    assert_eq!(
        validate_finished_on("2026-12-22T20:00:00-03:00").unwrap(),
        "2026-12-22T20:00:00-03:00"
    );
    // f64 rating boundary: just over 10 is rejected, not cast down.
    assert!(validate_rating_value(10.0000001).is_err());
    assert_eq!(validate_rating_value(8.55).unwrap(), 8.6);
}

#[test]
fn diary_recovers_interrupted_processing() {
    let tmp = TempDir::new("diary-interrupted");
    let path = tmp.path().join("diary.json");
    let mut store = DiaryStore::open(&path).expect("open");

    let mut pending = entry("White Knuckle", 9.7, "2026-12-22");
    pending.clip_path = Some("Videos/Hundy/clip-original.mp4".to_owned());
    pending.status = EntryStatus::Processing;
    store.add(pending).expect("add processing");
    store
        .add(entry("Hollow Knight", 10.0, "2026-12-20"))
        .expect("add ready");
    drop(store);

    // Next launch: the stuck entry becomes failed with an
    // explanation, keeping its original clip; ready entries
    // are untouched. Recovery is idempotent.
    let mut reopened = DiaryStore::open(&path).expect("reopen");
    assert_eq!(reopened.recover_interrupted().expect("recover"), 1);
    assert_eq!(reopened.recover_interrupted().expect("recover again"), 0);
    let entries = reopened.entries();
    assert_eq!(entries.len(), 2, "interrupted entry never disappears");
    let recovered = &entries[0];
    assert_eq!(recovered.game_name, "White Knuckle");
    assert_eq!(recovered.status, EntryStatus::Failed);
    assert_eq!(
        recovered.clip_path.as_deref(),
        Some("Videos/Hundy/clip-original.mp4"),
        "best available clip is kept"
    );
    assert!(recovered
        .status_message
        .as_deref()
        .unwrap_or_default()
        .contains("interrupted"));
    assert_eq!(entries[1].status, EntryStatus::Ready);

    // And the recovery itself persisted.
    let again = DiaryStore::open(&path).expect("reopen after recovery");
    assert_eq!(again.entries()[0].status, EntryStatus::Failed);
}

#[test]
fn diary_entries_without_status_default_to_ready() {
    // Diary files written before the status field existed must
    // keep loading, as ready entries.
    let tmp = TempDir::new("diary-legacy");
    let path = tmp.path().join("diary.json");
    write_file(
        &path,
        r#"[{"id":"old-1","game_name":"Hollow Knight","appid":367520,
                 "cover_url":null,"rating":10.0,"review":"Great.",
                 "clip_path":"Videos/Hundy/clip.mp4",
                 "finished_at":"2026-12-20"}]"#,
    );
    let store = DiaryStore::open(&path).expect("open legacy diary");
    assert_eq!(store.entries()[0].status, EntryStatus::Ready);
    assert_eq!(store.entries()[0].status_message, None);
}

// -- want to play (wishlist) --------------------------------------------

fn wishlist_entry(game_name: &str, appid: Option<u32>, added_at: &str) -> WishlistEntry {
    WishlistEntry {
        id: String::new(),
        game_name: game_name.to_owned(),
        appid,
        cover_url: appid.map(cover_url),
        added_at: added_at.to_owned(),
        updated_at: String::new(),
        deleted_at: None,
        shelf_status: ShelfStatus::Want,
        platform: None,
        igdb_id: None,
    }
}

#[test]
fn wishlist_add_order_dedup_and_reopen() {
    let tmp = TempDir::new("wishlist");
    let path = tmp.path().join("nested/wishlist.json");
    let mut store = WishlistStore::open(&path).expect("open fresh wishlist");
    assert!(store.entries().is_empty());

    let older = store
        .add(wishlist_entry(
            "Hollow Knight",
            Some(367520),
            "2026-12-20T10:00:00",
        ))
        .expect("add older");
    assert!(older.created && !older.revived);
    assert!(!older.entry.id.is_empty(), "id is generated when empty");
    assert_eq!(older.entry.updated_at, "2026-12-20T10:00:00");

    let newer = store
        .add(wishlist_entry(
            "White Knuckle",
            Some(3015490),
            "2026-12-22T21:51:00",
        ))
        .expect("add newer");
    assert!(newer.created);

    // Duplicate by appid: no second row, existing entry back.
    let dup = store
        .add(wishlist_entry(
            "Hollow Knight",
            Some(367520),
            "2026-12-23T09:00:00",
        ))
        .expect("add duplicate");
    assert!(!dup.created && !dup.revived);
    assert_eq!(dup.entry.id, older.entry.id);
    assert_eq!(store.entries().len(), 2);

    // Duplicate by normalized title when the appid is missing.
    let dup_name = store
        .add(wishlist_entry(
            "  white   knuckle ",
            None,
            "2026-12-23T09:00:00",
        ))
        .expect("add duplicate by name");
    assert!(!dup_name.created && !dup_name.revived);
    assert_eq!(store.entries().len(), 2);

    // Most recently added first, and it all survives a reopen.
    let names: Vec<String> = store.entries().into_iter().map(|e| e.game_name).collect();
    assert_eq!(names, vec!["White Knuckle", "Hollow Knight"]);
    let reopened = WishlistStore::open(&path).expect("reopen wishlist");
    assert_eq!(reopened.entries(), store.entries());
    assert!(reopened.contains(None, Some(367520), "anything"));
    assert!(reopened.contains(None, None, "White Knuckle"));
    assert!(!reopened.contains(None, Some(999), "Not Listed"));
}

#[test]
fn wishlist_remove_is_logical_and_readd_revives() {
    let tmp = TempDir::new("wishlist-remove");
    let path = tmp.path().join("wishlist.json");
    let mut store = WishlistStore::open(&path).expect("open");
    let added = store
        .add(wishlist_entry(
            "Hollow Knight",
            Some(367520),
            "2026-12-20T10:00:00",
        ))
        .expect("add");

    assert!(store
        .remove(&added.entry.id, "2026-12-22T12:00:00")
        .expect("remove"));
    assert!(!store
        .remove(&added.entry.id, "2026-12-22T12:01:00")
        .expect("remove again"));
    assert!(store.entries().is_empty(), "tombstone is not listed");
    assert!(!store.contains(None, Some(367520), "Hollow Knight"));

    // The tombstone persisted, with its stamps.
    let reopened = WishlistStore::open(&path).expect("reopen");
    assert!(reopened.entries().is_empty());
    let raw = std::fs::read_to_string(&path).expect("read raw wishlist");
    assert!(
        raw.contains("\"deleted_at\": \"2026-12-22T12:00:00\""),
        "{raw}"
    );
    assert!(
        raw.contains("\"updated_at\": \"2026-12-22T12:00:00\""),
        "{raw}"
    );

    // Re-adding revives the same row at the top of the list.
    let mut store = reopened;
    let revived = store
        .add(wishlist_entry(
            "Hollow Knight",
            Some(367520),
            "2026-12-23T08:00:00",
        ))
        .expect("re-add");
    assert!(revived.revived && !revived.created);
    assert_eq!(revived.entry.id, added.entry.id, "same row revived");
    assert_eq!(revived.entry.deleted_at, None);
    assert_eq!(revived.entry.added_at, "2026-12-23T08:00:00");
    assert_eq!(store.entries().len(), 1);
}

#[test]
fn wishlist_remove_matching_moves_game_to_diary() {
    // Logging a finished game takes it off the list in the
    // same motion, matched by appid or by title.
    let tmp = TempDir::new("wishlist-move");
    let path = tmp.path().join("wishlist.json");
    let mut store = WishlistStore::open(&path).expect("open");
    store
        .add(wishlist_entry(
            "Hollow Knight",
            Some(367520),
            "2026-12-20T10:00:00",
        ))
        .expect("add hk");
    store
        .add(wishlist_entry("Manual Game", None, "2026-12-21T10:00:00"))
        .expect("add manual");

    assert!(store
        .remove_matching(None, Some(367520), "Hollow Knight", "2026-12-22T20:00:00")
        .expect("move by appid"));
    assert!(store
        .remove_matching(None, None, "manual game", "2026-12-22T20:05:00")
        .expect("move by title"));
    assert!(!store
        .remove_matching(None, Some(367520), "Hollow Knight", "2026-12-22T20:06:00")
        .expect("move again"));
    assert!(store.entries().is_empty());

    let reopened = WishlistStore::open(&path).expect("reopen");
    assert!(reopened.entries().is_empty(), "removal persisted");
}

#[test]
fn wishlist_igdb_id_is_the_catalog_dedup_key() {
    // Same title, different IGDB ids (original vs remake) are
    // two shelf slots; same id under a retitled name is one.
    // igdb_id 0 sanitizes to None, old rows load without it.
    let tmp = TempDir::new("wishlist-igdb");
    let path = tmp.path().join("wishlist.json");
    let mut store = WishlistStore::open(&path).expect("open");
    let mut a = wishlist_entry("Resident Evil 2", None, "2026-12-20T10:00:00");
    a.igdb_id = Some(1942);
    let mut b = wishlist_entry("Resident Evil 2", None, "2026-12-20T11:00:00");
    b.igdb_id = Some(9614);
    assert!(store.add(a).expect("add original").created);
    assert!(store.add(b).expect("add remake").created);
    assert_eq!(store.entries().len(), 2);
    let mut c = wishlist_entry("RE2 (1998)", None, "2026-12-20T12:00:00");
    c.igdb_id = Some(1942);
    let dup = store.add(c).expect("add dup id");
    assert!(!dup.created && !dup.revived);
    assert!(store.contains(Some(9614), None, "anything"));
    assert!(store
        .remove_matching(Some(1942), None, "whatever", "2026-12-22T20:00:00")
        .expect("move by igdb id"));
    assert_eq!(store.entries().len(), 1);
    assert_eq!(clean_igdb_id(Some(0)), None);
    assert_eq!(clean_igdb_id(Some(7)), Some(7));
}

#[test]
fn wishlist_rejects_empty_name_and_corrupt_file() {
    let tmp = TempDir::new("wishlist-bad");
    let path = tmp.path().join("wishlist.json");
    let mut store = WishlistStore::open(&path).expect("open");
    assert!(store
        .add(wishlist_entry("   ", None, "2026-12-22T10:00:00"))
        .is_err());
    assert!(store.entries().is_empty());

    write_file(&path, "{ this is not json");
    assert!(WishlistStore::open(&path).is_err());
}

// -- capture ring --------------------------------------------------------

fn segment(name: &str, started_unix: u64, duration_secs: u32) -> Segment {
    Segment {
        path: PathBuf::from(name),
        started_unix,
        duration_secs,
    }
}

#[test]
fn plan_clip_selects_covering_segments_in_order() {
    // 30s segments from t=0 to t=180, deliberately shuffled.
    let segments = vec![
        segment("seg-120.mp4", 120, 30),
        segment("seg-0.mp4", 0, 30),
        segment("seg-150.mp4", 150, 30),
        segment("seg-60.mp4", 60, 30),
        segment("seg-30.mp4", 30, 30),
        segment("seg-90.mp4", 90, 30),
    ];
    // Last 120s up to t=180: window [60, 180).
    assert_eq!(
        plan_clip(&segments, 180, 120),
        vec![
            PathBuf::from("seg-60.mp4"),
            PathBuf::from("seg-90.mp4"),
            PathBuf::from("seg-120.mp4"),
            PathBuf::from("seg-150.mp4"),
        ]
    );
    // Window starting mid-segment keeps the partially overlapping one.
    assert_eq!(
        plan_clip(&segments, 180, 100),
        vec![
            PathBuf::from("seg-60.mp4"),
            PathBuf::from("seg-90.mp4"),
            PathBuf::from("seg-120.mp4"),
            PathBuf::from("seg-150.mp4"),
        ]
    );
    // Asking for more than the ring holds returns what exists.
    assert_eq!(plan_clip(&segments, 180, 3600).len(), 6);
    // Nothing recorded recently / zero-length request: empty.
    assert!(plan_clip(&segments, 10_000, 120).is_empty());
    assert!(plan_clip(&segments, 180, 0).is_empty());
    assert!(plan_clip(&[], 180, 120).is_empty());
}

#[test]
fn prune_drops_only_fully_expired_segments() {
    let segments = vec![
        segment("seg-0.mp4", 0, 30),
        segment("seg-30.mp4", 30, 30),
        segment("seg-60.mp4", 60, 30),
        segment("seg-90.mp4", 90, 30),
    ];
    // Keep last 60s up to t=120: cutoff 60. seg-30 ends exactly at the
    // cutoff (pruned), seg-60 still overlaps the window (kept).
    assert_eq!(
        segments_to_prune(&segments, 120, 60),
        vec![PathBuf::from("seg-0.mp4"), PathBuf::from("seg-30.mp4")]
    );
    assert!(segments_to_prune(&segments, 120, 3600).is_empty());
}

// -- match_running_game --------------------------------------------------

fn game(appid: u32, name: &str, install_dir: &str) -> InstalledGame {
    InstalledGame {
        appid,
        name: name.to_owned(),
        install_dir: install_dir.to_owned(),
        library_path: r"D:\SteamLibrary".to_owned(),
        cover_url: cover_url(appid),
        cover_urls: cover_urls(appid),
    }
}

#[test]
fn matches_by_install_dir_case_and_separator_insensitive() {
    let games = vec![
        game(1, "Game", r"D:\SteamLibrary\steamapps\common\Game"),
        game(2, "Game 2", r"D:\SteamLibrary\steamapps\common\Game 2"),
    ];
    // Boundary check: "Game 2" process must not match "Game".
    let matched = match_running_game(
        &games,
        r"d:/steamlibrary/steamapps/common/game 2/bin/game2.exe",
        "",
    );
    assert_eq!(matched.map(|g| g.appid), Some(2));

    let matched = match_running_game(
        &games,
        r"D:\SteamLibrary\steamapps\common\Game\game.exe",
        "Unrelated Window",
    );
    assert_eq!(matched.map(|g| g.appid), Some(1));
}

#[test]
fn matches_by_window_title_as_fallback() {
    let games = vec![
        game(
            1,
            "Hollow Knight",
            r"D:\SteamLibrary\steamapps\common\Hollow Knight",
        ),
        game(
            2,
            "ELDEN RING",
            r"D:\SteamLibrary\steamapps\common\ELDEN RING",
        ),
    ];
    // Exact title, case-insensitive.
    assert_eq!(
        match_running_game(&games, r"C:\elsewhere\app.exe", "elden ring").map(|g| g.appid),
        Some(2)
    );
    // Title containing the game name.
    assert_eq!(
        match_running_game(&games, "", "Hollow Knight - Version 1.5").map(|g| g.appid),
        Some(1)
    );
    // Process path wins over a conflicting title.
    assert_eq!(
        match_running_game(
            &games,
            r"D:\SteamLibrary\steamapps\common\Hollow Knight\hollow_knight.exe",
            "ELDEN RING",
        )
        .map(|g| g.appid),
        Some(1)
    );
    // No signal at all.
    assert_eq!(match_running_game(&games, "", ""), None);
    assert_eq!(
        match_running_game(&games, r"C:\elsewhere\app.exe", "Calculator"),
        None
    );
}

// -- storefront search ---------------------------------------------------

/// Trimmed-down capture of the live storesearch payload shape.
const STORE_SEARCH_FIXTURE: &str = r#"{
        "total": 5,
        "items": [
            {
                "type": "app",
                "name": "Hollow Knight",
                "id": 367520,
                "tiny_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/367520/capsule_231x87.jpg",
                "metascore": "87",
                "price": {"currency": "USD", "initial": 1499, "final": 1499}
            },
            {
                "type": "app",
                "name": "Hollow Knight: Silksong",
                "id": 1030300,
                "tiny_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1030300/capsule_231x87.jpg",
                "price": {"currency": "USD", "initial": 1999, "final": 1999}
            },
            {
                "type": "app",
                "name": "Resident Evil Requiem",
                "id": 3764200,
                "tiny_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/64f506b9b6210df6055136e7017f2082957e5b22/capsule_231x87.jpg?t=1796970339"
            },
            {"type": "app", "name": "Hollow Knight", "id": 367520},
            {"type": "app", "name": "367521", "id": 367521},
            {"type": "app", "name": "No Id Game"},
            {"type": "app", "id": 42},
            {"type": "app", "name": "String Id Game", "id": "12345"}
        ]
    }"#;

#[test]
fn parses_store_search_fixture() {
    let games = parse_store_search(STORE_SEARCH_FIXTURE, STORE_SEARCH_LIMIT);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    // Duplicate appid, placeholder name, missing id and missing name
    // are skipped; relevance order from the store is preserved.
    assert_eq!(
        names,
        vec![
            "Hollow Knight",
            "Hollow Knight: Silksong",
            "Resident Evil Requiem",
            "String Id Game"
        ]
    );
    let hollow = &games[0];
    assert_eq!(hollow.appid, 367520);
    // Primary persists, so it is the exact payload URL (known to
    // resolve); the chain still tries portrait candidates first.
    assert_eq!(
            hollow.cover_url,
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/367520/capsule_231x87.jpg"
        );
    assert_eq!(hollow.cover_urls, cover_urls(367520));
    assert!(!hollow.installed && !hollow.in_diary);
    // Hash-folder game (Requiem, verified live 2026-12-22): every
    // guessed canonical path 404s, so the persisted primary must
    // be the exact payload URL, and the chain must end with it —
    // portrait guesses first, guaranteed real art last.
    let requiem = &games[2];
    assert_eq!(requiem.appid, 3764200);
    assert_eq!(requiem.cover_url, "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/64f506b9b6210df6055136e7017f2082957e5b22/capsule_231x87.jpg?t=1796970339");
    assert_eq!(
            requiem.cover_urls[0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/library_600x900_2x.jpg"
        );
    assert_eq!(
            requiem.cover_urls.last().map(String::as_str),
            Some("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/64f506b9b6210df6055136e7017f2082957e5b22/capsule_231x87.jpg?t=1796970339")
        );
}

#[test]
fn store_search_garbage_and_empty_are_empty_not_panic() {
    assert!(parse_store_search("", 10).is_empty());
    assert!(parse_store_search("not json", 10).is_empty());
    assert!(parse_store_search(r#"{"total": 0, "items": []}"#, 10).is_empty());
    assert!(parse_store_search(r#"{"total": 3}"#, 10).is_empty());
    assert!(parse_store_search(r#"{"items": "nope"}"#, 10).is_empty());
    assert!(parse_store_search(STORE_SEARCH_FIXTURE, 0).is_empty());
}

#[test]
fn store_search_respects_limit() {
    let games = parse_store_search(STORE_SEARCH_FIXTURE, 2);
    assert_eq!(games.len(), 2);
    assert_eq!(games[1].name, "Hollow Knight: Silksong");
}

#[test]
fn store_search_url_encodes_term() {
    assert_eq!(
        store_search_url("hollow knight"),
        "https://store.steampowered.com/api/storesearch/?term=hollow%20knight&l=english&cc=US"
    );
    assert_eq!(
            store_search_url("  NieR: Automata™ & co  "),
            "https://store.steampowered.com/api/storesearch/?term=NieR%3A%20Automata%E2%84%A2%20%26%20co&l=english&cc=US"
        );
}

// Real featured-categories shape: an object of sections, each with
// `items` carrying numeric `type` (0 = app, 1/2 = package/bundle).
const STORE_POPULAR_FIXTURE: &str = r#"{
        "top_sellers": {
            "id": "cat_topsellers",
            "name": "Top Sellers",
            "items": [
                {
                    "id": 730,
                    "type": 0,
                    "name": "Counter-Strike 2",
                    "discounted": false,
                    "discount_percent": 0,
                    "original_price": null,
                    "final_price": 0,
                    "currency": "USD",
                    "large_capsule_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/capsule_616x353.jpg",
                    "small_capsule_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/capsule_231x87.jpg",
                    "windows_available": true,
                    "mac_available": false,
                    "linux_available": true
                },
                {"id": 999001, "type": 2, "name": "Some Bundle"},
                {"id": 570, "type": 0, "name": "Dota 2"},
                {"id": 730, "type": 0, "name": "Counter-Strike 2"},
                {"id": 123456, "type": 0, "name": "123456"},
                {"id": 999002, "type": 1, "name": "Some Package"},
                {"id": 1086940, "type": 0, "name": "Baldur's Gate 3"},
                {"type": 0, "name": "No Id Game"},
                {"id": 42, "type": 0}
            ]
        },
        "new_releases": {
            "id": "cat_newreleases",
            "name": "New Releases",
            "items": [{"id": 111, "type": 0, "name": "New Release Game"}]
        },
        "specials": {
            "id": "cat_specials",
            "name": "Specials",
            "items": [{"id": 222, "type": 0, "name": "Special Game"}]
        },
        "genres": {"id": "cat_genres", "name": "Genres", "items": []},
        "status": 1
    }"#;

#[test]
fn parses_store_popular_top_sellers() {
    let games = parse_store_popular(STORE_POPULAR_FIXTURE, STORE_POPULAR_LIMIT);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    // Bundles/packages (type != 0), duplicate appid, placeholder name,
    // missing id and missing name are skipped; store order is kept.
    // Only 3 usable top sellers is short of the fill target, so
    // new_releases then specials top the list up, deduplicated.
    assert_eq!(
        names,
        vec![
            "Counter-Strike 2",
            "Dota 2",
            "Baldur's Gate 3",
            "New Release Game",
            "Special Game"
        ]
    );
    let cs2 = &games[0];
    assert_eq!(cs2.appid, 730);
    assert_eq!(
            cs2.cover_url,
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/capsule_616x353.jpg"
        );
    assert_eq!(cs2.cover_urls, cover_urls(730));
    assert!(!cs2.installed && !cs2.in_diary);
}

#[test]
fn store_popular_falls_back_when_top_sellers_empty() {
    // Empty top_sellers: new_releases first, then specials,
    // deduplicated across sections, bundles still filtered.
    let body = r#"{
            "top_sellers": {"id": "cat_topsellers", "name": "Top Sellers", "items": []},
            "new_releases": {"items": [
                {"id": 111, "type": 0, "name": "Alpha"},
                {"id": 999003, "type": 2, "name": "Alpha Bundle"},
                {"id": 222, "type": 0, "name": "Beta"}
            ]},
            "specials": {"items": [
                {"id": 111, "type": 0, "name": "Alpha"},
                {"id": 333, "type": 0, "name": "Gamma"},
                {"id": 222, "type": 0, "name": "Beta"}
            ]}
        }"#;
    let games = parse_store_popular(body, STORE_POPULAR_LIMIT);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(names, vec!["Alpha", "Beta", "Gamma"]);

    // Missing top_sellers section falls back the same way.
    let body = r#"{"specials": {"items": [{"id": 333, "type": 0, "name": "Gamma"}]}}"#;
    let games = parse_store_popular(body, STORE_POPULAR_LIMIT);
    assert_eq!(games.len(), 1);
    assert_eq!(games[0].name, "Gamma");

    // Top_sellers present but everything filtered out (only a
    // bundle) also counts as empty and falls back.
    let body = r#"{
            "top_sellers": {"items": [{"id": 999004, "type": 2, "name": "Only A Bundle"}]},
            "new_releases": {"items": [{"id": 111, "type": 0, "name": "Alpha"}]}
        }"#;
    let games = parse_store_popular(body, STORE_POPULAR_LIMIT);
    assert_eq!(games.len(), 1);
    assert_eq!(games[0].name, "Alpha");
}

#[test]
fn store_popular_tolerates_missing_and_string_type() {
    let body = r#"{"top_sellers": {"items": [
            {"id": 111, "name": "No Type Game"},
            {"id": 222, "type": "app", "name": "String Type Game"},
            {"id": 333, "type": "bundle", "name": "String Bundle"}
        ]}}"#;
    let games = parse_store_popular(body, STORE_POPULAR_LIMIT);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(names, vec!["No Type Game", "String Type Game"]);
}

#[test]
fn store_popular_garbage_and_empty_are_empty_not_panic() {
    assert!(parse_store_popular("", 10).is_empty());
    assert!(parse_store_popular("not json", 10).is_empty());
    assert!(parse_store_popular("{}", 10).is_empty());
    assert!(parse_store_popular(r#"{"top_sellers": {"items": "nope"}}"#, 10).is_empty());
    assert!(parse_store_popular(r#"{"top_sellers": []}"#, 10).is_empty());
    assert!(parse_store_popular(STORE_POPULAR_FIXTURE, 0).is_empty());
}

#[test]
fn store_popular_respects_limit() {
    let games = parse_store_popular(STORE_POPULAR_FIXTURE, 2);
    assert_eq!(games.len(), 2);
    assert_eq!(games[1].name, "Dota 2");
}

#[test]
fn store_popular_filters_steam_hardware_and_fills() {
    // Hardware rides in top_sellers as plain type-0 apps; it must
    // not reach Discover, and the list fills back up from
    // new_releases/specials (deduplicated) to the fill target.
    let body = r#"{
            "top_sellers": {"items": [
                {"id": 900001, "type": 0, "name": "Steam Machine"},
                {"id": 730, "type": 0, "name": "Counter-Strike 2"},
                {"id": 900002, "type": 0, "name": "Steam Deck OLED"},
                {"id": 900003, "type": 0, "name": "Steam Frame"},
                {"id": 900004, "type": 0, "name": "Steam Controller"},
                {"id": 3764200, "type": 0, "name": "Resident Evil Requiem",
                 "large_capsule_image": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/capsule_616x353.jpg"},
                {"id": 900005, "type": 0, "name": "Valve Index VR Kit"},
                {"id": 252490, "type": 0, "name": "SteamWorld Dig"}
            ]},
            "new_releases": {"items": [
                {"id": 730, "type": 0, "name": "Counter-Strike 2"},
                {"id": 111, "type": 0, "name": "Alpha"},
                {"id": 900006, "type": 0, "name": "Steam Deck Docking Station"},
                {"id": 222, "type": 0, "name": "Beta"}
            ]},
            "specials": {"items": [
                {"id": 111, "type": 0, "name": "Alpha"},
                {"id": 333, "type": 0, "name": "Gamma"},
                {"id": 444, "type": 0, "name": "Delta"},
                {"id": 555, "type": 0, "name": "Epsilon"},
                {"id": 666, "type": 0, "name": "Zeta"},
                {"id": 777, "type": 0, "name": "Eta"},
                {"id": 888, "type": 0, "name": "Theta"}
            ]}
        }"#;
    let games = parse_store_popular(body, STORE_POPULAR_LIMIT);
    let names: Vec<&str> = games.iter().map(|g| g.name.as_str()).collect();
    assert_eq!(
        names,
        vec![
            "Counter-Strike 2",
            "Resident Evil Requiem",
            "SteamWorld Dig",
            "Alpha",
            "Beta",
            "Gamma",
            "Delta",
            "Epsilon",
            "Zeta",
            "Eta"
        ],
        "hardware out, filled to target, no duplicates"
    );
    // Payload large_capsule_image host drives the cover chain.
    let requiem = &games[1];
    assert_eq!(
            requiem.cover_urls[0],
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3764200/library_600x900_2x.jpg"
        );
    // A smaller caller limit still wins over the fill target.
    assert_eq!(parse_store_popular(body, 2).len(), 2);
    // Search is not hardware-filtered: asking for it by name works.
    let search = r#"{"items": [{"type": "app", "name": "Steam Deck", "id": 900002}]}"#;
    assert_eq!(parse_store_search(search, 10).len(), 1);
}

#[test]
fn store_popular_url_is_featured_categories() {
    assert_eq!(
        store_popular_url(),
        "https://store.steampowered.com/api/featuredcategories/?l=english&cc=US"
    );
}

// -- capture media: encoder choice ---------------------------------------

const ENCODERS_FIXTURE: &str = "\
Encoders:
 V..... = Video
 A..... = Audio
 ------
 V....D libx264              libx264 H.264 / AVC / MPEG-4 AVC (codec h264)
 V....D h264_nvenc           NVIDIA NVENC H.264 encoder (codec h264)
 V....D h264_amf             AMD AMF H.264 Encoder (codec h264)
 V....D mpeg4                MPEG-4 part 2 (codec mpeg4)
 A..... aac                  AAC (Advanced Audio Coding)
";

#[test]
fn encoder_choice_prefers_nvenc_then_amf_then_x264() {
    assert_eq!(
        parse_encoders(ENCODERS_FIXTURE),
        vec![VideoEncoder::Nvenc, VideoEncoder::Amf, VideoEncoder::X264]
    );
    assert_eq!(choose_encoder(ENCODERS_FIXTURE), Some(VideoEncoder::Nvenc));

    let amf_only = " V....D h264_amf  AMD AMF\n V....D libx264  x264\n";
    assert_eq!(choose_encoder(amf_only), Some(VideoEncoder::Amf));

    let x264_only = " V....D libx264  x264\n";
    assert_eq!(choose_encoder(x264_only), Some(VideoEncoder::X264));

    assert_eq!(choose_encoder(""), None);
    assert_eq!(choose_encoder("garbage\nno encoders here"), None);
    // A description mentioning nvenc is not an encoder row.
    assert_eq!(
        choose_encoder(" V....D mpeg4  mentions h264_nvenc in text\n"),
        None
    );
}

#[test]
fn encoder_fallback_chain_walks_down() {
    assert_eq!(
        encoder_fallback_chain(VideoEncoder::Nvenc),
        vec![
            VideoEncoder::Nvenc,
            VideoEncoder::Amf,
            VideoEncoder::Qsv,
            VideoEncoder::X264,
            VideoEncoder::OpenH264
        ]
    );
    assert_eq!(
        encoder_fallback_chain(VideoEncoder::Amf),
        vec![
            VideoEncoder::Amf,
            VideoEncoder::Qsv,
            VideoEncoder::X264,
            VideoEncoder::OpenH264
        ]
    );
    assert_eq!(
        encoder_fallback_chain(VideoEncoder::X264),
        vec![VideoEncoder::X264, VideoEncoder::OpenH264]
    );
}

#[test]
fn encoder_args_target_1080p60_with_caps() {
    let nvenc = encoder_args(VideoEncoder::Nvenc, CAPTURE_FPS, 10).join(" ");
    assert!(nvenc.contains("-c:v h264_nvenc"), "{nvenc}");
    assert!(nvenc.contains("-preset p5"), "{nvenc}");
    assert!(nvenc.contains("-cq 23"), "{nvenc}");
    assert!(nvenc.contains("-maxrate 16M"), "{nvenc}");
    assert!(nvenc.contains("-g 120"), "60fps x 2s GOP: {nvenc}");
    assert!(
        !nvenc.contains("pix_fmt"),
        "zero-copy: no format forcing: {nvenc}"
    );

    let amf = encoder_args(VideoEncoder::Amf, CAPTURE_FPS, 10).join(" ");
    assert!(amf.contains("-c:v h264_amf"), "{amf}");
    assert!(amf.contains("-quality balanced"), "{amf}");
    assert!(amf.contains("-maxrate 16M"), "{amf}");
    assert!(amf.contains("-g 120"), "{amf}");

    let x264 = encoder_args(VideoEncoder::X264, CAPTURE_FPS, 10).join(" ");
    assert!(x264.contains("-c:v libx264"), "{x264}");
    assert!(x264.contains("-preset veryfast"), "{x264}");
    assert!(x264.contains("-crf 21"), "{x264}");
    assert!(x264.contains("-maxrate 12M"), "{x264}");
    assert!(x264.contains("-pix_fmt yuv420p"), "{x264}");
    assert!(x264.contains("-sc_threshold 0"), "{x264}");
    assert!(x264.contains("-g 120"), "{x264}");
    // GOP follows the keyframe interval, not the segment length.
    let other_segment = encoder_args(VideoEncoder::Nvenc, CAPTURE_FPS, 30).join(" ");
    assert!(other_segment.contains("-g 120"), "{other_segment}");
}

#[test]
fn ddagrab_filter_zero_copy_only_for_hardware_encoders() {
    assert_eq!(
        ddagrab_filter(VideoEncoder::Nvenc, 60),
        "ddagrab=output_idx=0:framerate=60"
    );
    assert_eq!(
        ddagrab_filter(VideoEncoder::Amf, 60),
        "ddagrab=output_idx=0:framerate=60"
    );
    assert_eq!(
        ddagrab_filter(VideoEncoder::X264, 60),
        "ddagrab=output_idx=0:framerate=60,hwdownload,format=bgra"
    );
}

#[test]
fn clip_size_estimate_two_minutes() {
    let tracks = plan_audio_tracks(&AudioTrackKind::ALL);
    let estimate = estimate_clip_size(VideoEncoder::Nvenc, 120, &tracks);
    // (10 Mbit/s video + 448 kbit/s audio) * 120 s / 8.
    assert_eq!(estimate.typical_bytes, (10_000_000 + 448_000) * 120 / 8);
    // (16 Mbit/s cap + audio) * 120 s / 8.
    assert_eq!(estimate.max_bytes, (16_000_000 + 448_000) * 120 / 8);
    assert!(estimate.typical_bytes < estimate.max_bytes);

    let silent = estimate_clip_size(VideoEncoder::X264, 120, &[]);
    assert_eq!(silent.max_bytes, 12_000_000 * 120 / 8);
}

// -- capture media: audio track planning ---------------------------------

#[test]
fn audio_track_plan_order_titles_bitrates() {
    // Input order does not matter; canonical order wins, deduped.
    let plan = plan_audio_tracks(&[
        AudioTrackKind::Mic,
        AudioTrackKind::Game,
        AudioTrackKind::Game,
    ]);
    let titles: Vec<&str> = plan.iter().map(|t| t.title.as_str()).collect();
    assert_eq!(titles, vec!["Game", "Microphone"]);
    assert_eq!(plan[0].bitrate_bps, 192_000);
    assert_eq!(plan[1].bitrate_bps, 128_000);

    let all = plan_audio_tracks(&AudioTrackKind::ALL);
    assert_eq!(all.len(), 3);
    assert_eq!(all[1].title, "Discord");
    assert_eq!(AudioTrackKind::Discord.dir_name(), "audio-discord");
    assert!(plan_audio_tracks(&[]).is_empty());
}

#[test]
fn wav_header_is_float32_stereo_48k() {
    let header = wav_header(384_000, AUDIO_SAMPLE_RATE, AUDIO_CHANNELS);
    assert_eq!(&header[0..4], b"RIFF");
    assert_eq!(
        u32::from_le_bytes(header[4..8].try_into().unwrap()),
        36 + 384_000
    );
    assert_eq!(&header[8..12], b"WAVE");
    assert_eq!(u16::from_le_bytes(header[20..22].try_into().unwrap()), 3); // float
    assert_eq!(u16::from_le_bytes(header[22..24].try_into().unwrap()), 2);
    assert_eq!(
        u32::from_le_bytes(header[24..28].try_into().unwrap()),
        48_000
    );
    // byte rate = 48000 * 8, block align = 8, bits = 32
    assert_eq!(
        u32::from_le_bytes(header[28..32].try_into().unwrap()),
        384_000
    );
    assert_eq!(u16::from_le_bytes(header[32..34].try_into().unwrap()), 8);
    assert_eq!(u16::from_le_bytes(header[34..36].try_into().unwrap()), 32);
    assert_eq!(&header[36..40], b"data");
    assert_eq!(
        u32::from_le_bytes(header[40..44].try_into().unwrap()),
        384_000
    );
}

#[test]
fn audio_segment_grid_and_filenames() {
    assert_eq!(aligned_segment_start(1_700_000_007, 10), 1_700_000_000);
    assert_eq!(aligned_segment_start(1_700_000_000, 10), 1_700_000_000);
    assert_eq!(audio_segment_filename(1_700_000_000), "seg-1700000000.wav");
    assert_eq!(
        parse_audio_segment_filename("seg-1700000000.wav"),
        Some(1_700_000_000)
    );
    assert_eq!(parse_audio_segment_filename("seg-20261222191900.ts"), None);
    assert_eq!(parse_audio_segment_filename("notes.txt"), None);
}

fn audio_segments(starts: &[u64]) -> Vec<Segment> {
    starts
        .iter()
        .map(|&started_unix| Segment {
            path: PathBuf::from(audio_segment_filename(started_unix)),
            started_unix,
            duration_secs: 10,
        })
        .collect()
}

#[test]
fn plan_audio_track_trims_or_offsets_to_video_window() {
    // Audio grid starts 7 s before the video window: trim 7 s.
    let segments = audio_segments(&[100, 110, 120, 130]);
    let planned = plan_audio_track(&segments, 107, 137).expect("covers window");
    assert_eq!(planned.trim_secs, 7.0);
    assert_eq!(planned.offset_secs, 0.0);
    assert_eq!(planned.segments.len(), 4);

    // Audio started 13 s after the window opened: delay it.
    let segments = audio_segments(&[120, 130]);
    let planned = plan_audio_track(&segments, 107, 137).expect("covers half+");
    assert_eq!(planned.trim_secs, 0.0);
    assert_eq!(planned.offset_secs, 13.0);

    // Exact alignment: neither.
    let segments = audio_segments(&[110, 120, 130]);
    let planned = plan_audio_track(&segments, 110, 140).expect("exact");
    assert_eq!(planned.trim_secs, 0.0);
    assert_eq!(planned.offset_secs, 0.0);
}

#[test]
fn plan_audio_track_rejects_thin_coverage() {
    // One 10 s segment against a 120 s window: omit the track.
    let segments = audio_segments(&[200]);
    assert!(plan_audio_track(&segments, 100, 220).is_none());
    assert!(plan_audio_track(&[], 100, 220).is_none());
    assert!(plan_audio_track(&segments, 220, 100).is_none());
}

#[test]
fn plan_clip_segments_matches_plan_clip() {
    let segments = audio_segments(&[100, 110, 120, 130, 140]);
    let planned = plan_clip_segments(&segments, 145, 30);
    let starts: Vec<u64> = planned.iter().map(|s| s.started_unix).collect();
    assert_eq!(starts, vec![110, 120, 130, 140]);
    assert_eq!(
        plan_clip(&segments, 145, 30),
        planned.iter().map(|s| s.path.clone()).collect::<Vec<_>>()
    );
}

// -- capture media: mux arguments ----------------------------------------

#[test]
fn mux_args_without_audio_is_plain_stream_copy() {
    let args = build_mux_args(
        Path::new("video.txt"),
        &[],
        Some(120.0),
        Path::new("clip.mp4"),
    );
    let joined = args.join(" ");
    assert!(
        joined.contains("-f concat -safe 0 -i video.txt"),
        "{joined}"
    );
    assert!(joined.contains("-c copy"), "{joined}");
    assert!(!joined.contains("aac"), "{joined}");
    assert!(joined.ends_with("clip.mp4"), "{joined}");
}

#[test]
fn mux_args_with_three_tracks_maps_and_titles() {
    let plans = plan_audio_tracks(&AudioTrackKind::ALL);
    let tracks: Vec<MuxTrackInput> = plans
        .into_iter()
        .enumerate()
        .map(|(i, plan)| MuxTrackInput {
            plan,
            concat_list: PathBuf::from(format!("track{i}.txt")),
            trim_secs: if i == 0 { 7.0 } else { 0.0 },
            offset_secs: if i == 2 { 3.0 } else { 0.0 },
        })
        .collect();
    let args = build_mux_args(
        Path::new("video.txt"),
        &tracks,
        Some(120.0),
        Path::new("clip.mp4"),
    );
    let joined = args.join(" ");
    // Video stream-copied, never re-encoded.
    assert!(joined.contains("-map 0:v:0 -c:v copy"), "{joined}");
    // Each layer mapped, AAC-encoded at its bitrate, titled.
    assert!(
        joined.contains("-map 1:a:0 -c:a:0 aac -b:a:0 192k"),
        "{joined}"
    );
    assert!(joined.contains("-metadata:s:a:0 title=Game"), "{joined}");
    assert!(
        joined.contains("-map 2:a:0 -c:a:1 aac -b:a:1 128k"),
        "{joined}"
    );
    assert!(joined.contains("-metadata:s:a:1 title=Discord"), "{joined}");
    assert!(
        joined.contains("-map 3:a:0 -c:a:2 aac -b:a:2 128k"),
        "{joined}"
    );
    assert!(
        joined.contains("-metadata:s:a:2 title=Microphone"),
        "{joined}"
    );
    // Sync compensation lands before its input.
    let trim_pos = joined.find("-ss 7.000").expect("trim present");
    let track0_pos = joined.find("-i track0.txt").expect("track0 input");
    assert!(trim_pos < track0_pos, "{joined}");
    let offset_pos = joined.find("-itsoffset 3.000").expect("offset present");
    let track2_pos = joined.find("-i track2.txt").expect("track2 input");
    assert!(offset_pos < track2_pos, "{joined}");
    assert!(joined.contains("-t 120.000"), "{joined}");
    assert!(joined.ends_with("clip.mp4"), "{joined}");
}

#[test]
fn concat_list_escapes_quotes() {
    let contents = concat_list_contents(&[
        PathBuf::from("C:/ring/seg-1.wav"),
        PathBuf::from("C:/o'brien/seg-2.wav"),
    ]);
    assert_eq!(
        contents,
        "file 'C:/ring/seg-1.wav'\nfile 'C:/o'\\''brien/seg-2.wav'\n"
    );
}

// -- settings -------------------------------------------------------------

#[test]
fn settings_defaults_and_sanitize() {
    let settings = Settings::default();
    assert_eq!(settings.modal_position, ModalPosition::LeftMiddle);
    assert!(!settings.watermark_enabled);
    assert_eq!(settings.watermark_duration_secs, 5);
    assert_eq!(settings.buffer_minutes, DEFAULT_BUFFER_MINUTES);
    assert_eq!(settings.clip_buffer_secs(), CLIP_BUFFER_SECS);
    assert_eq!(settings.ring_keep_secs(), RING_KEEP_SECS);

    // Duration clamps into 2..=15; other fields pass through.
    let low = Settings {
        watermark_duration_secs: 0,
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(low.watermark_duration_secs, 2);
    let high = Settings {
        watermark_duration_secs: 99,
        watermark_enabled: true,
        modal_position: ModalPosition::Center,
        clips_dir: Some("  D:\\Clips  ".to_owned()),
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(high.watermark_duration_secs, 15);
    assert!(high.watermark_enabled);
    assert_eq!(high.modal_position, ModalPosition::Center);
    // Configured clips folder is trimmed; blank means default.
    assert_eq!(high.clips_dir.as_deref(), Some(r"D:\Clips"));
    let blank = Settings {
        clips_dir: Some("   ".to_owned()),
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(blank.clips_dir, None);

    // Buffer minutes clamp to 1..=30 (disk bound).
    let zero = Settings {
        buffer_minutes: 0,
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(zero.buffer_minutes, MIN_BUFFER_MINUTES);
    assert_eq!(zero.clip_buffer_secs(), 60);
    assert_eq!(zero.ring_keep_secs(), 120);
    let huge = Settings {
        buffer_minutes: 999,
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(huge.buffer_minutes, MAX_BUFFER_MINUTES);
    assert_eq!(huge.clip_buffer_secs(), 1800);
    assert_eq!(huge.ring_keep_secs(), 1860);
    assert_eq!(buffer_clip_secs(5), 300);
    assert_eq!(buffer_ring_keep_secs(5), 360);

    // Hotkey canonicalizes; invalid combinations fall back.
    assert_eq!(settings.hotkey, "ctrl+alt+f9");
    assert_eq!(
        canonical_hotkey("Shift + Ctrl + K").as_deref(),
        Some("ctrl+shift+k")
    );
    assert_eq!(canonical_hotkey("f8").as_deref(), Some("f8"));
    assert_eq!(canonical_hotkey("shift+f8").as_deref(), Some("shift+f8"));
    assert_eq!(canonical_hotkey("k"), None);
    assert_eq!(canonical_hotkey("shift+k"), None);
    assert_eq!(canonical_hotkey("ctrl+escape"), None);
    assert_eq!(canonical_hotkey("ctrl+ctrl+k"), None);
    assert_eq!(canonical_hotkey("ctrl+k+j"), None);
    let bad = Settings {
        hotkey: "banana".to_owned(),
        ..Settings::default()
    }
    .sanitized();
    assert_eq!(bad.hotkey, "ctrl+alt+f9");
}

#[test]
fn settings_serde_kebab_case_and_missing_fields() {
    let json = serde_json::to_string(&Settings {
        modal_position: ModalPosition::RightBottom,
        watermark_enabled: true,
        watermark_duration_secs: 7,
        clips_dir: Some(r"D:\Clips".to_owned()),
        ..Settings::default()
    })
    .expect("serialize");
    assert!(
        json.contains(r#""modal_position":"right-bottom""#),
        "{json}"
    );
    assert!(json.contains(r#""watermark_enabled":true"#), "{json}");
    assert!(json.contains(r#""watermark_duration_secs":7"#), "{json}");
    assert!(json.contains(r#""clips_dir":"D:\\Clips""#), "{json}");
    assert!(json.contains(r#""accent_color":"ultraviolet""#), "{json}");

    // Files from older builds (missing fields) load with defaults.
    // Legacy pre-grid value migrates to the equivalent corner.
    let legacy: Settings =
        serde_json::from_str(r#"{"modal_position":"bottom-right"}"#).expect("legacy");
    assert_eq!(legacy.modal_position, ModalPosition::RightBottom);
    let partial: Settings =
        serde_json::from_str(r#"{"modal_position":"center"}"#).expect("partial");
    assert_eq!(partial.modal_position, ModalPosition::Center);
    assert!(!partial.watermark_enabled);
    assert_eq!(partial.watermark_duration_secs, 5);
    assert_eq!(partial.clips_dir, None);
    assert_eq!(partial.accent_color, AccentColor::Ultraviolet);
    let red: Settings = serde_json::from_str(r#"{"accent_color":"imperial-red"}"#).expect("accent");
    assert_eq!(red.accent_color, AccentColor::ImperialRed);
    assert_eq!(red.accent_color.hex(), "#fb3640");
    assert_eq!(red.accent_color.ffmpeg_color(), "0xfb3640");
    // Share audience: old files default to friends + unasked,
    // so nothing auto-posts before the one-time question.
    assert_eq!(partial.share_audience, ShareAudience::Friends);
    assert!(!partial.share_audience_asked);
    let offline: Settings =
        serde_json::from_str(r#"{"share_audience":"offline","share_audience_asked":true}"#)
            .expect("audience");
    assert_eq!(offline.share_audience, ShareAudience::Offline);
    assert!(offline.share_audience_asked);
    let empty: Settings = serde_json::from_str("{}").expect("empty object");
    assert_eq!(empty, Settings::default());
    // Language: old files load as not-chosen; installer/Settings
    // values round-trip as "en" / "pt-BR".
    assert_eq!(partial.language, None);
    let pt: Settings = serde_json::from_str(r#"{"language":"pt-BR"}"#).expect("language");
    assert_eq!(pt.language, Some(AppLanguage::PtBr));
    assert!(serde_json::to_string(&pt)
        .expect("serialize pt")
        .contains(r#""language":"pt-BR""#));
}

#[test]
fn settings_store_roundtrip_missing_and_corrupt() {
    let tmp = TempDir::new("settings");
    let path = tmp.path().join("nested/settings.json");

    // Missing file: defaults, never an error.
    let mut store = SettingsStore::open(&path);
    assert_eq!(store.get(), Settings::default());

    // Update sanitizes, persists, and returns what was stored.
    let saved = store
        .update(Settings {
            modal_position: ModalPosition::Center,
            watermark_enabled: true,
            watermark_duration_secs: 99,
            clips_dir: Some(r"E:\Game Clips".to_owned()),
            ..Settings::default()
        })
        .expect("update");
    assert_eq!(saved.watermark_duration_secs, 15);
    assert_eq!(store.get(), saved);
    assert_eq!(SettingsStore::open(&path).get(), saved);

    // Corrupt file: defaults again (settings never block the app),
    // and the next update rewrites it cleanly.
    write_file(&path, "{ not json !!");
    let mut store = SettingsStore::open(&path);
    assert_eq!(store.get(), Settings::default());
    let saved = store
        .update(Settings {
            modal_position: ModalPosition::RightBottom,
            ..Settings::default()
        })
        .expect("update after corrupt");
    assert_eq!(SettingsStore::open(&path).get(), saved);
}

#[test]
fn resolve_clips_dir_priority() {
    let videos = Path::new("/home/dan/Videos");
    let app_data = Path::new("/home/dan/AppData/Roaming/dev.dannyahia.hundy");

    // Default: <Videos>/Hundy, not AppData.
    assert_eq!(
        resolve_clips_dir(None, Some(videos), app_data),
        PathBuf::from("/home/dan/Videos/Hundy")
    );
    // Configured folder wins over the default, trimmed.
    assert_eq!(
        resolve_clips_dir(Some("  /mnt/clips  "), Some(videos), app_data),
        PathBuf::from("/mnt/clips")
    );
    // Blank configured value means default, never a relative path.
    assert_eq!(
        resolve_clips_dir(Some("   "), Some(videos), app_data),
        PathBuf::from("/home/dan/Videos/Hundy")
    );
    // No Videos folder from the platform: legacy AppData location.
    assert_eq!(
        resolve_clips_dir(None, None, app_data),
        app_data.join("clips")
    );
}

#[test]
fn clip_path_within_current_and_legacy_roots() {
    let roots = vec![
        PathBuf::from("/home/dan/Videos/Hundy"),
        PathBuf::from("/home/dan/AppData/Roaming/dev.dannyahia.hundy/clips"),
    ];
    // New clips and pre-move legacy clips are both valid.
    assert!(clip_path_within_roots(
        Path::new("/home/dan/Videos/Hundy/clip-1.mp4"),
        &roots
    ));
    assert!(clip_path_within_roots(
        Path::new("/home/dan/AppData/Roaming/dev.dannyahia.hundy/clips/clip-0.mp4"),
        &roots
    ));
    // Anything else is rejected, including a sibling-prefix trick.
    assert!(!clip_path_within_roots(
        Path::new("/home/dan/Videos/HundyEvil/clip-1.mp4"),
        &roots
    ));
    assert!(!clip_path_within_roots(Path::new("/etc/passwd"), &roots));
    assert!(!clip_path_within_roots(
        Path::new("/home/dan/Videos/Hundy/clip-1.mp4"),
        &[]
    ));
}

#[test]
fn attachable_image_extension_and_safe_name() {
    for name in ["shot.PNG", "a.jpg", "b.jpeg", "c.webp"] {
        assert!(
            attachable_image_extension(Path::new(name)).is_some(),
            "{name}"
        );
    }
    for name in ["clip.mp4", "noext", ".png", "x.gif"] {
        assert!(
            attachable_image_extension(Path::new(name)).is_none(),
            "{name}"
        );
    }
    assert_eq!(
        attached_image_file_name(Path::new(r"C:\Shots\Final Boss!.PNG"), 42, 3).as_deref(),
        Some("screenshot-Final-Boss-42-3.png")
    );
}

#[test]
fn attachable_clip_extension_and_safe_name() {
    for name in ["a.mp4", "a.MOV", "a.mkv", "a.webm", "a.avi"] {
        assert!(
            attachable_clip_extension(Path::new(name)).is_some(),
            "{name}"
        );
    }
    for name in ["a.txt", "a.mp4.exe", "noext", ".mp4"] {
        assert!(
            attachable_clip_extension(Path::new(name)).is_none(),
            "{name}"
        );
    }
    assert_eq!(
        attached_clip_file_name(Path::new(r"C:\Videos\My Ending (final).MP4"), 123, 7).as_deref(),
        Some("attached-My-Ending-final-123-7.mp4")
    );
    // Hostile / empty stems sanitize to something safe and non-empty.
    assert_eq!(
        attached_clip_file_name(Path::new("../../etc/passwd.mkv"), 1, 2).as_deref(),
        Some("attached-passwd-1-2.mkv")
    );
    assert_eq!(
        attached_clip_file_name(Path::new("CON.mov"), 1, 2).as_deref(),
        Some("attached-CON-1-2.mov"),
        "prefix defuses Windows reserved names"
    );
    assert_eq!(
        attached_clip_file_name(Path::new("!!!.webm"), 1, 2).as_deref(),
        Some("attached-clip-1-2.webm")
    );
    assert!(attached_clip_file_name(Path::new("notes.txt"), 1, 2).is_none());
    // Long stems are capped.
    let long = attached_clip_file_name(Path::new(&format!("{}.mp4", "a".repeat(200))), 1, 2)
        .expect("long name");
    assert!(
        long.len() <= "attached-".len() + 60 + "-1-2.mp4".len(),
        "{long}"
    );
}

// -- modal position --------------------------------------------------------

#[test]
fn modal_position_xy_nine_positions() {
    // 1920x1080 monitor at origin, 480x480 logical window, scale 1.
    assert_eq!(
        modal_position_xy(ModalPosition::Center, 0, 0, 1920, 1080, 480.0, 480.0, 1.0),
        (720, 300)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::LeftMiddle,
            0,
            0,
            1920,
            1080,
            480.0,
            480.0,
            1.0
        ),
        (16, 300)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::RightBottom,
            0,
            0,
            1920,
            1080,
            480.0,
            480.0,
            1.0
        ),
        (1920 - 480 - 16, 1080 - 480 - 48)
    );
    // Corners and edge centers of the 3x3 grid.
    assert_eq!(
        modal_position_xy(ModalPosition::LeftTop, 0, 0, 1920, 1080, 480.0, 480.0, 1.0),
        (16, 16)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::CenterTop,
            0,
            0,
            1920,
            1080,
            480.0,
            480.0,
            1.0
        ),
        (720, 16)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::RightMiddle,
            0,
            0,
            1920,
            1080,
            480.0,
            480.0,
            1.0
        ),
        (1920 - 480 - 16, 300)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::CenterBottom,
            0,
            0,
            1920,
            1080,
            480.0,
            480.0,
            1.0
        ),
        (720, 1080 - 480 - 48)
    );
}

#[test]
fn modal_position_xy_scale_offset_and_clamp() {
    // Secondary monitor at (1920, 0), 150% scale: window is
    // 720x720 physical, margins scale too.
    assert_eq!(
        modal_position_xy(
            ModalPosition::LeftMiddle,
            1920,
            0,
            2560,
            1440,
            480.0,
            480.0,
            1.5
        ),
        (1920 + 24, (1440 - 720) / 2)
    );
    assert_eq!(
        modal_position_xy(
            ModalPosition::RightBottom,
            1920,
            0,
            2560,
            1440,
            480.0,
            480.0,
            1.5
        ),
        (1920 + 2560 - 720 - 24, 1440 - 720 - 72)
    );
    // Window bigger than the monitor pins to the top-left corner.
    assert_eq!(
        modal_position_xy(ModalPosition::Center, 100, 50, 800, 600, 480.0, 480.0, 2.0),
        (100, 50)
    );
    // Expanded editor (560x660) still fits a 1080p monitor.
    assert_eq!(
        modal_position_xy(
            ModalPosition::LeftMiddle,
            0,
            0,
            1920,
            1080,
            560.0,
            660.0,
            1.0
        ),
        (16, 210)
    );
}

// -- trim -------------------------------------------------------------------

#[test]
fn trim_validate_clamps_and_rejects() {
    let ok = TrimRange {
        start_secs: 10.0,
        end_secs: 70.5,
    }
    .validate(300.0)
    .expect("valid");
    assert_eq!(ok.len_secs(), 60.5);

    // Past the end / before the start: clamped to the clip, never
    // beyond it (the editor only cuts the past).
    let clamped = TrimRange {
        start_secs: -5.0,
        end_secs: 999.0,
    }
    .validate(300.0)
    .expect("clamped");
    assert_eq!(
        clamped,
        TrimRange {
            start_secs: 0.0,
            end_secs: 300.0
        }
    );

    // Inverted, empty, sub-second, non-finite, bad duration.
    assert!(TrimRange {
        start_secs: 50.0,
        end_secs: 50.0
    }
    .validate(300.0)
    .is_err());
    assert!(TrimRange {
        start_secs: 60.0,
        end_secs: 50.0
    }
    .validate(300.0)
    .is_err());
    assert!(TrimRange {
        start_secs: 50.0,
        end_secs: 50.5
    }
    .validate(300.0)
    .is_err());
    assert!(TrimRange {
        start_secs: f64::NAN,
        end_secs: 50.0
    }
    .validate(300.0)
    .is_err());
    assert!(TrimRange {
        start_secs: 0.0,
        end_secs: f64::INFINITY
    }
    .validate(300.0)
    .is_err());
    assert!(TrimRange {
        start_secs: 0.0,
        end_secs: 10.0
    }
    .validate(0.0)
    .is_err());
    // Exactly one second is allowed.
    assert!(TrimRange {
        start_secs: 299.0,
        end_secs: 300.0
    }
    .validate(300.0)
    .is_ok());
}

#[test]
fn trim_args_stream_copy_seek_before_input() {
    let args = build_trim_args(
        Path::new("clips/clip-1.mp4"),
        &TrimRange {
            start_secs: 12.5,
            end_secs: 72.5,
        },
        &["Game".to_owned(), "Discord".to_owned()],
        Path::new("clips/clip-2-trim.mp4"),
    );
    let joined = args.join(" ");
    let seek = joined.find("-ss 12.500").expect("seek");
    let input = joined.find("-i clips/clip-1.mp4").expect("input");
    assert!(seek < input, "-ss before -i: {joined}");
    assert!(joined.contains("-t 60.000"), "{joined}");
    assert!(joined.contains("-map 0 -c copy"), "{joined}");
    assert!(joined.contains("-avoid_negative_ts make_zero"), "{joined}");
    assert!(joined.contains("-metadata:s:a:0 title=Game"), "{joined}");
    assert!(joined.contains("-metadata:s:a:1 title=Discord"), "{joined}");
    assert!(joined.ends_with("clips/clip-2-trim.mp4"), "{joined}");
    assert!(!joined.contains("libx264"), "no re-encode: {joined}");
}

#[test]
fn clip_buffer_constants() {
    assert_eq!(CLIP_BUFFER_SECS, 300);
    assert_eq!(RING_KEEP_SECS, 360);
    assert_eq!(KEYFRAME_INTERVAL_SECS, 2);
    assert_eq!(DEFAULT_BUFFER_MINUTES, 5);
    assert_eq!(buffer_clip_secs(DEFAULT_BUFFER_MINUTES), CLIP_BUFFER_SECS);
    assert_eq!(
        buffer_ring_keep_secs(DEFAULT_BUFFER_MINUTES),
        RING_KEEP_SECS
    );
}

// -- card burn seal -----------------------------------------------------------

#[test]
fn escape_filter_path_escapes_backslash_colon_quote() {
    assert_eq!(
        escape_filter_path(Path::new(r"C:\Users\Dan\title.txt")),
        r"C\:\\Users\\Dan\\title.txt"
    );
    assert_eq!(
        escape_filter_path(Path::new("/tmp/o'brien/title.txt")),
        r"/tmp/o\\'brien/title.txt"
    );
    assert_eq!(
        escape_filter_path(Path::new("/tmp/plain/title.txt")),
        "/tmp/plain/title.txt"
    );
}

#[test]
fn seal_texts_match_prototype() {
    assert_eq!(seal_score_text(11.0), "11");
    assert_eq!(seal_score_text(10.0), "10");
    assert_eq!(seal_score_text(9.0), "9.0");
    assert_eq!(seal_score_text(6.5), "6.5");
    assert_eq!(seal_display_title("  Outer   Wilds "), "OUTER WILDS");
    assert_eq!(seal_display_title(""), "UNTITLED GAME");
    let long = seal_display_title(&"A".repeat(60));
    assert_eq!(long.chars().count(), 36);
    assert!(long.ends_with('…'));
    // Prototype meta, uppercased for drawtext; @ added once.
    assert_eq!(
        seal_meta("2026-12-27", ".dannyah").as_deref(),
        Some("DEC 27, 2026 · @.DANNYAH")
    );
    assert_eq!(
        seal_meta("2026-12-27T10:00:00Z", "@.dannyah").as_deref(),
        Some("DEC 27, 2026 · @.DANNYAH")
    );
    assert_eq!(
        seal_meta("2024-02-29", "  ").as_deref(),
        Some("FEB 29, 2024")
    );
    // Impossible or unparseable dates never print.
    assert_eq!(seal_meta("2026-02-29", "Dan"), None);
    assert_eq!(seal_meta("2026-13-01", "Dan"), None);
    assert_eq!(seal_meta("27/12/2026", "Dan"), None);
    assert_eq!(seal_meta("", "Dan"), None);
}

#[test]
fn seal_barcode_is_deterministic_and_contained() {
    let bars = seal_barcode_bars("Outer Wilds|11|2026-12-27");
    assert_eq!(bars, seal_barcode_bars("Outer Wilds|11|2026-12-27"));
    // Prototype generator's fixed opening bars.
    assert_eq!(&bars[..2], &[(0, 3), (5, 1)]);
    assert!(bars.iter().all(|(x, w)| x + w <= 128 && *w >= 1));
    assert!(bars.len() > 15, "irregular bars, not a texture: {bars:?}");
    // A different record burns a different code.
    assert_ne!(bars, seal_barcode_bars("Outer Wilds|9.0|2026-12-27"));
    assert_ne!(bars, seal_barcode_bars("Hades|11|2026-12-27"));
    assert!(!seal_barcode_bars("").is_empty());
}

#[test]
fn seal_geometry_follows_prototype_masses() {
    let eleven = seal_geometry("11", "OUTER WILDS", "DEC 27, 2026 · @.DANNYAH");
    assert_eq!(eleven.score_width, 176);
    assert_eq!(eleven.height, SEAL_HEIGHT);
    assert_eq!(eleven.width, eleven.score_width + eleven.card_width);
    // "9.0" is wider than the 88px-minimum mass at prototype
    // scale, so its mass grows; the slab never shrinks below
    // barcode + padding.
    let nine = seal_geometry("9.0", "OUTER WILDS", "DEC 27, 2026 · @.DANNYAH");
    assert!(nine.score_width > 176, "{nine:?}");
    assert!(eleven.card_width >= SEAL_BARCODE_WIDTH + 96);
    // Long titles widen the slab but stay inside the cap.
    let long = seal_geometry("11", &"W".repeat(36), "DEC 27, 2026 · @PLAYER");
    assert!(long.width <= SEAL_MAX_WIDTH, "{long:?}");
    assert!(long.card_width > eleven.card_width);
}

#[test]
fn watermark_args_burn_the_seal() {
    let card = WatermarkCard {
        title: "OUTER WILDS",
        title_file: Path::new("tmp/title.txt"),
        score: "11",
        score_file: Path::new("tmp/score.txt"),
        is_eleven: true,
        meta: "DEC 27, 2026 · @.DANNYAH",
        meta_file: Path::new("tmp/meta.txt"),
        barcode_code: "Outer Wilds|11|2026-12-27",
        display_fontfile: Some(Path::new(r"C:\Windows\Fonts\impact.ttf")),
        mono_fontfile: Some(Path::new(r"C:\Windows\Fonts\consola.ttf")),
        duration_secs: 8,
        accent: AccentColor::Ultraviolet,
        language: AppLanguage::En,
        encoder: VideoEncoder::Nvenc,
        audio_titles: &["Game".to_owned(), "Microphone".to_owned()],
        audio_reencode: false,
    };
    let args = build_watermark_args(
        Path::new("clips/clip-1.mp4"),
        &card,
        Path::new("clips/clip-2-card.mp4"),
    );
    let joined = args.join(" ");
    // One input only: no cover, no masks — the seal is drawn.
    assert!(
        joined.contains("-i clips/clip-1.mp4 -filter_complex"),
        "{joined}"
    );
    assert!(!joined.contains("cover.jpg"), "{joined}");
    assert!(!joined.contains("boxblur"), "{joined}");
    // Score mass in the accent for an 11; Night slab, bone
    // hairline, kicker in accent-bright, title bone, meta muted.
    assert!(
        joined.contains("color=0xb84bf0:t=224:replace=1"),
        "{joined}"
    );
    assert!(
        joined.contains("color=0x050807:t=224:replace=1"),
        "{joined}"
    );
    assert!(joined.contains("color=0xf4f2ec@0.28:t=2"), "{joined}");
    assert!(joined.contains("text='FINISHED · HUNDY'"), "{joined}");
    assert!(joined.contains("fontsize=96"), "{joined}");
    assert!(
        joined.contains("fontsize=48:fontcolor=0xf4f2ec"),
        "{joined}"
    );
    assert!(
        joined.contains("fontsize=24:fontcolor=0xa8b0a9"),
        "{joined}"
    );
    assert!(
        joined.contains(r"fontfile='C\:\\Windows\\Fonts\\impact.ttf'"),
        "{joined}"
    );
    assert!(
        joined.contains(r"fontfile='C\:\\Windows\\Fonts\\consola.ttf'"),
        "{joined}"
    );
    // Barcode bars are drawboxes at 2x inside the slab.
    assert!(
        joined.matches("h=28:color=0xb84bf0:t=28:replace=1").count() > 15,
        "{joined}"
    );
    // Prototype timing at duration 8: stamp 0.4..0.64 at scale
    // 1.5 -> 1, leaves 7.2..8.0, bottom-left margin 32/1920.
    assert!(
        joined.contains("fade=t=in:st=0.4:d=0.24:alpha=1"),
        "{joined}"
    );
    assert!(
        joined.contains("fade=t=out:st=7.20:d=0.8:alpha=1"),
        "{joined}"
    );
    assert!(joined.contains("enable='between(t,0.4,8)'"), "{joined}");
    assert!(joined.contains("32/1920*main_w"), "{joined}");
    assert!(joined.contains("eval=frame"), "{joined}");
    // Mapping/encode unchanged: full re-encode, audio copied.
    assert!(joined.contains("-map [vout] -map 0:a?"), "{joined}");
    assert!(joined.contains("-c:v h264_nvenc"), "{joined}");
    assert!(joined.contains("-c:a copy"), "{joined}");
    // NVENC gets its native surface format, square pixels and
    // even dimensions with a floor — never the filter's
    // negotiated yuv420p over odd/anamorphic geometry (the
    // SUPERHOT burn's bare "Invalid argument" from the encoder
    // thread, 2026-12-29).
    assert!(joined.contains("setsar=1,pad="), "{joined}");
    assert!(joined.contains("format=nv12"), "{joined}");
    assert!(joined.contains("-pix_fmt nv12"), "{joined}");
    assert!(joined.ends_with("clips/clip-2-card.mp4"), "{joined}");
}

#[test]
fn watermark_args_bone_mass_and_short_duration() {
    let card = WatermarkCard {
        title: "HADES",
        title_file: Path::new("tmp/title.txt"),
        score: "9.0",
        score_file: Path::new("tmp/score.txt"),
        is_eleven: false,
        meta: "DEC 27, 2026 · @PLAYER",
        meta_file: Path::new("tmp/meta.txt"),
        barcode_code: "Hades|9.0|2026-12-27",
        display_fontfile: None,
        mono_fontfile: None,
        duration_secs: 5,
        accent: AccentColor::ImperialRed,
        language: AppLanguage::PtBr,
        encoder: VideoEncoder::X264,
        audio_titles: &[],
        audio_reencode: true,
    };
    let args = build_watermark_args(
        Path::new("clips/clip-1.mp4"),
        &card,
        Path::new("clips/clip-2-card.mp4"),
    );
    let joined = args.join(" ");
    // Non-11 score mass is bone; the accent still carries the
    // barcode (and the brightened kicker).
    assert!(
        joined.contains("color=0xf4f2ec:t=224:replace=1"),
        "{joined}"
    );
    assert!(
        joined.contains("h=28:color=0xfb3640:t=28:replace=1"),
        "{joined}"
    );
    assert!(!joined.contains("fontfile="), "{joined}");
    // Duration 5: stamp-in keeps 0.4 s, exit keeps its 0.8 s
    // (4.2..5.0); the hold absorbs the shorter setting.
    assert!(
        joined.contains("fade=t=in:st=0.4:d=0.24:alpha=1"),
        "{joined}"
    );
    assert!(
        joined.contains("fade=t=out:st=4.20:d=0.8:alpha=1"),
        "{joined}"
    );
    assert!(joined.contains("enable='between(t,0.4,5)'"), "{joined}");
    assert!(joined.contains("-c:v libx264"), "{joined}");
    // Fallback burn re-encodes audio to AAC (MP4-safe), and the
    // output is padded to even dimensions (160x90 floor) before
    // the software encoder's yuv420p conversion.
    assert!(joined.contains("-c:a aac"), "{joined}");
    assert!(
        joined.contains("setsar=1,pad=w='max(ceil(iw/2)*2\\,160)':h='max(ceil(ih/2)*2\\,90)'"),
        "{joined}"
    );
    assert!(joined.contains("format=yuv420p"), "{joined}");
    assert!(joined.contains("-pix_fmt yuv420p"), "{joined}");
}

/// Real-ffmpeg reproduction of the SUPERHOT failure shape: an
/// odd-sized clip, the embedded TTFs as explicit fontfiles, a
/// fontconfig environment pointing nowhere (the bundled Windows
/// ffmpeg has no default config), and the software fallback
/// encoder. Skips cleanly where ffmpeg or a software H.264
/// encoder is absent; where it runs, the burn must produce a
/// non-empty clip instead of the fontconfig crash.
#[test]
fn watermark_burn_runs_in_real_ffmpeg_without_fontconfig() {
    use std::process::Command;
    let encoders = Command::new("ffmpeg")
        .args(["-hide_banner", "-encoders"])
        .output();
    let Ok(encoders) = encoders else { return };
    let listing = String::from_utf8_lossy(&encoders.stdout);
    let encoder = if listing.contains("libx264") {
        VideoEncoder::X264
    } else if listing.contains("libopenh264") {
        VideoEncoder::OpenH264
    } else {
        return;
    };
    let fonts = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../src-tauri/resources/fonts");
    let display = fonts.join("Anton-Regular.ttf");
    let mono = fonts.join("DejaVuSansMono.ttf");
    if !display.exists() || !mono.exists() {
        return;
    }
    let dir = std::env::temp_dir().join(format!("hundy-card-test-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).expect("temp dir");
    let input = dir.join("in.mp4");
    let made = Command::new("ffmpeg")
        .args([
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=321x181:rate=30:duration=2.5",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=48000:duration=2.5",
            "-shortest",
            "-c:v",
            encoder.ffmpeg_name(),
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
        ])
        .arg(&input)
        .status()
        .expect("ffmpeg runs");
    assert!(made.success(), "synthetic clip");
    let title_file = dir.join("title.txt");
    let score_file = dir.join("score.txt");
    let meta_file = dir.join("meta.txt");
    std::fs::write(&title_file, "SUPERHOT").unwrap();
    std::fs::write(&score_file, "9,0").unwrap();
    std::fs::write(&meta_file, "DEC 29, 2026 · @.DANNYAH").unwrap();
    let out = dir.join("out.mp4");
    let card = WatermarkCard {
        title: "SUPERHOT",
        title_file: &title_file,
        score: "9,0",
        score_file: &score_file,
        is_eleven: false,
        meta: "DEC 29, 2026 · @.DANNYAH",
        meta_file: &meta_file,
        barcode_code: "SUPERHOT|9.0|2026-12-29",
        display_fontfile: Some(&display),
        mono_fontfile: Some(&mono),
        duration_secs: 2,
        accent: AccentColor::ImperialRed,
        language: AppLanguage::PtBr,
        encoder,
        audio_titles: &["Game".to_owned()],
        audio_reencode: true,
    };
    let args = build_watermark_args(&input, &card, &out);
    let output = Command::new("ffmpeg")
        .args(&args)
        // The bundled Windows ffmpeg's fontconfig has no default
        // config file; explicit fontfiles must carry the burn.
        .env("FONTCONFIG_FILE", dir.join("no-such-fonts.conf"))
        .output()
        .expect("ffmpeg runs");
    assert!(
        output.status.success(),
        "burn failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    assert!(
        std::fs::metadata(&out)
            .map(|m| m.len() > 0)
            .unwrap_or(false),
        "empty burn output"
    );
    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn card_settings_defaults_and_sanitize() {
    let settings = Settings::default();
    assert_eq!(settings.card_author, "Player");
    let old: Settings = serde_json::from_str("{}").expect("old settings");
    assert_eq!(old.card_author, "Player");
    assert_eq!(old.buffer_minutes, DEFAULT_BUFFER_MINUTES);
    // Settings files from builds with the 3D-box toggle still
    // load: the removed field is ignored, and never written back.
    let legacy: Settings = serde_json::from_str(
        r#"{"card_box_style":"box-3d","card_author":"  Dan  ","buffer_minutes":12}"#,
    )
    .expect("legacy settings with removed field");
    assert_eq!(legacy.buffer_minutes, 12);
    assert_eq!(legacy.clone().sanitized().card_author, "Dan");
    let written = serde_json::to_string(&legacy.sanitized()).expect("serialize");
    assert!(!written.contains("card_box_style"), "{written}");
    assert!(written.contains(r#""buffer_minutes":12"#), "{written}");
    let blank = Settings {
        card_author: "   ".into(),
        ..Settings::default()
    };
    assert_eq!(blank.sanitized().card_author, "Player");
    // UI scale: default 100, clamped 75..=150, snapped to 5.
    assert_eq!(Settings::default().ui_scale_percent, 100);
    let old: Settings = serde_json::from_str("{}").expect("old settings");
    assert_eq!(old.ui_scale_percent, 100);
    for (raw, want) in [
        (10, 75),
        (82, 80),
        (83, 85),
        (100, 100),
        (149, 150),
        (999, 150),
    ] {
        let scaled = Settings {
            ui_scale_percent: raw,
            ..Settings::default()
        };
        assert_eq!(scaled.sanitized().ui_scale_percent, want, "{raw}");
    }
}

#[test]
fn audio_track_selection_defaults_and_kinds() {
    let all = AudioTrackSelection::default();
    assert!(all.all_selected());
    assert_eq!(all.selected(), AudioTrackKind::ALL.to_vec());
    let game_only = AudioTrackSelection {
        game: true,
        discord: false,
        mic: false,
    };
    assert!(!game_only.all_selected());
    assert_eq!(game_only.selected(), vec![AudioTrackKind::Game]);
    assert!(game_only.contains(AudioTrackKind::Game));
    assert!(!game_only.contains(AudioTrackKind::Mic));
    // Missing fields in an old/partial settings file default on.
    let partial: AudioTrackSelection =
        serde_json::from_str(r#"{"mic":false}"#).expect("partial selection");
    assert!(partial.game && partial.discord && !partial.mic);
    assert_eq!(GameAudioMode::default(), GameAudioMode::Isolated);
    let settings: Settings = serde_json::from_str(r#"{"game_audio_mode":"system"}"#).expect("mode");
    assert_eq!(settings.game_audio_mode, GameAudioMode::System);
    assert!(settings.audio_tracks.all_selected());
}

#[test]
fn parse_clip_audio_tracks_by_title() {
    // Real `ffmpeg -i` stderr shape; Discord absent at capture
    // time, so Microphone is stream 2, not 3.
    let stderr = "\
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'clip.mp4':
  Duration: 00:05:00.00, start: 0.000000, bitrate: 12000 kb/s
  Stream #0:0[0x1](und): Video: h264 (High), yuv420p, 1920x1080, 60 fps
    Metadata:
      handler_name    : VideoHandler
  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo, fltp, 192 kb/s
    Metadata:
      name            : Game
      handler_name    : SoundHandler
  Stream #0:2[0x3](und): Audio: aac (LC), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      name            : Microphone
";
    assert_eq!(
        parse_clip_audio_tracks(stderr),
        vec![(1, AudioTrackKind::Game), (2, AudioTrackKind::Mic)]
    );
    // Silent clip and foreign audio: nothing recognized.
    assert!(parse_clip_audio_tracks("  Stream #0:0: Video: h264\n").is_empty());
    let foreign = "  Stream #0:1: Audio: aac\n    Metadata:\n      title : Commentary\n";
    assert!(parse_clip_audio_tracks(foreign).is_empty());
}

#[test]
fn track_select_args_keep_only_chosen_streams() {
    let args = build_track_select_args(
        Path::new("clips/clip-1.mp4"),
        &[(1, AudioTrackKind::Game)],
        Path::new("clips/clip-1-tracks.mp4"),
    );
    let joined = args.join(" ");
    assert!(joined.contains("-map 0:v -map 0:1 -c copy"), "{joined}");
    assert!(joined.contains("-metadata:s:a:0 title=Game"), "{joined}");
    assert!(!joined.contains("0:2"), "{joined}");
    // No audio kept: video-only remux.
    let silent = build_track_select_args(
        Path::new("clips/clip-1.mp4"),
        &[],
        Path::new("clips/clip-1-tracks.mp4"),
    )
    .join(" ");
    assert!(silent.contains("-map 0:v -c copy"), "{silent}");
}

// -- main-window geometry ----------------------------------------------

#[test]
fn window_centers_on_primary_work_area() {
    // 1920x1040 work area (taskbar excluded), default window.
    assert_eq!(
        centered_window_position((0, 0, 1920, 1040), 1180, 820),
        (370, 110)
    );
    // Second monitor at a negative offset centers there, and an
    // oversized window pins to the monitor's top-left.
    assert_eq!(
        centered_window_position((-1920, 0, 1920, 1080), 1180, 820),
        (-1550, 130)
    );
    assert_eq!(
        centered_window_position((0, 0, 800, 600), 1180, 820),
        (0, 0)
    );
}

#[test]
fn saved_window_geometry_is_respected_and_clamped() {
    let monitors = [(0, 0, 1920, 1040), (1920, 0, 1920, 1080)];
    let on_second = WindowState {
        x: 2200,
        y: 100,
        width: 1180,
        height: 820,
        maximized: false,
    };
    assert_eq!(sane_window_state(on_second, &monitors), Some(on_second));
    // Hanging off the right edge but reachable: pulled back in.
    let hanging = WindowState {
        x: 3400,
        y: 100,
        width: 1180,
        height: 820,
        maximized: true,
    };
    assert_eq!(
        sane_window_state(hanging, &monitors),
        Some(WindowState { x: 2660, ..hanging })
    );
}

#[test]
fn nonsense_window_geometry_falls_back_to_centering() {
    let monitors = [(0, 0, 1920, 1040)];
    // Monitor unplugged: nothing of it is reachable.
    let gone = WindowState {
        x: 4000,
        y: 100,
        width: 1180,
        height: 820,
        maximized: false,
    };
    assert_eq!(sane_window_state(gone, &monitors), None);
    // Only a sliver of titlebar on screen.
    let sliver = WindowState {
        x: 1900,
        y: 100,
        width: 1180,
        height: 820,
        maximized: false,
    };
    assert_eq!(sane_window_state(sliver, &monitors), None);
    // Absurd sizes never restore.
    let tiny = WindowState {
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        maximized: false,
    };
    assert_eq!(sane_window_state(tiny, &monitors), None);
    assert_eq!(sane_window_state(gone, &[]), None);
}

#[test]
fn loginusers_picks_most_recent_account() {
    let text = r#"
"users"
{
    "76561198000000001"
    {
        "AccountName" "old"
        "MostRecent" "0"
    }
    "76561198000000002"
    {
        "AccountName" "dan"
        "MostRecent" "1"
    }
}
"#;
    assert_eq!(
        parse_loginusers_steam_id(text).as_deref(),
        Some("76561198000000002")
    );
    assert_eq!(parse_loginusers_steam_id("garbage"), None);
}

#[test]
fn steam_hours_from_public_feed_only() {
    let xml = "<gamesList><privacyState>public</privacyState><games>        <game><appID>620</appID><name>Portal 2</name>        <hoursOnRecord>12.5</hoursOnRecord></game>        <game><appID>570</appID><hoursOnRecord>1,234.5</hoursOnRecord></game>        </games></gamesList>";
    assert_eq!(parse_steam_hours_on_record(xml, 620), Some(12.5));
    assert_eq!(parse_steam_hours_on_record(xml, 570), Some(1234.5));
    assert_eq!(parse_steam_hours_on_record(xml, 999), None);
    let private = "<gamesList><privacyState>private</privacyState></gamesList>";
    assert_eq!(parse_steam_hours_on_record(private, 620), None);
}
