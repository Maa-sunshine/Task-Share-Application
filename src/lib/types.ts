export type Process = { id:string; label:string; short_tag:string; official:string; person_a:string; person_b:string; my_rule:string; pitfall:string; sort_order:number };
export type WorkLog = { id:string; process_id:string|null; process_label:string; person_tag:string; status:"uncertain"|"confirmed"|"hold"|"skipped"|"completed"; fact:string; insight:string; slot_start:string|null; slot_end:string|null; work_date?:string|null; todo_id?:string|null; user_id:string; role:string; created_at:string; helpful_count:number };
export type Todo = { id:string; user_id:string; work_date:string; process_id:string|null; task_label:string; sort_order:number; created_at:string; completed:boolean; planned_slot_start?:string|null };
export type AppSettings = { reminder_interval:30|60; slot_interval:30|60 };
export const PEOPLE = ["@自（自分の工夫）", "@A（Aさん流）", "@B（Bさん流）", "@ル（公式仕様）"];
export const demoProcesses: Process[] = [
 {id:"receive",label:"データ受領",short_tag:"前",official:"必須項目：取引先コード・金額・対象月",person_a:"空欄があっても一旦取り込んで後で聞く",person_b:"受領時点で全項目が埋まっていないと差し戻し",my_rule:"受領直後に必須3項目を確認し不足は即チャット確認",pitfall:"Aさん通りに進めるとBさんチェック時に差し戻し",sort_order:1},
 {id:"process",label:"加工・集計",short_tag:"中",official:"数値は半角・税込金額で統一",person_a:"自分用メモ列を右端に追加して作業",person_b:"余計な列やメモが残っているとNG",my_rule:"作業用シートで加工後、提出用は指定列だけ残す",pitfall:"途中経過の見た目（余白・列）にBさんは厳しい",sort_order:2},
 {id:"import",label:"システム取込",short_tag:"シ",official:"CSV(UTF-8) / ファイル名規則あり",person_a:"ファイル名は「請求データ_最新」で上書き",person_b:"YYYYMMDD_部署名_請求 形式が必須",my_rule:"必ず日付プレフィックス付きで保存してから取込",pitfall:"上書き方式は履歴が追えずトラブルの元",sort_order:3},
 {id:"invoice",label:"請求書発行",short_tag:"請",official:"支払サイト・振込先口座の一致確認",person_a:"前回コピーで金額だけ書き換え",person_b:"口座変更有無の履歴チェック印が必要",my_rule:"前回コピー後、口座欄と支払期日を必ず確認",pitfall:"金額さえ合っていればOKという油断が危険",sort_order:4},
 {id:"submit",label:"本社提出",short_tag:"本",official:"毎月25日 15:00締切 / 指定フォルダ格納",person_a:"完了報告なしでフォルダに入れるだけ",person_b:"格納後にチャットで件数・合計金額を報告",my_rule:"格納後、定型文で件数と合計金額を即報告",pitfall:"報連相がなくても提出の証跡を残す",sort_order:5}
];
