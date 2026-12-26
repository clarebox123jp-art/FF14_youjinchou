/* 活動專區：在投票卡片顯示進行中的投票（用 REST 讀公開資料，讀不到就不顯示） */
const el = document.getElementById("voteNext");
try {
  const r = await fetch("https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents:runQuery", {
    method: "POST", body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "votePolls" }], where: { fieldFilter: { field: { fieldPath: "ends" }, op: "GREATER_THAN", value: { timestampValue: new Date().toISOString() } } }, orderBy: [{ field: { fieldPath: "ends" } }], limit: 20 } })
  });
  if (r.ok) {
    const l = (await r.json()).filter((x) => x.document);
    if (l.length) { el.textContent = `投票中：${l[0].document.fields.title.stringValue}${l.length > 1 ? `，還有 ${l.length - 1} 項` : ""}`; el.hidden = false; }
  }
} catch (_) {}
