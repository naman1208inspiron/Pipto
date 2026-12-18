import { pack, download } from "./backup";
document.querySelector("button").onclick = async () => {
  const status = document.querySelector("#result");
  try {
    const get = (k) => localStorage.getItem("bd_" + k);
    const data = JSON.parse(get("data"));
    if (!data) throw Error("No Pipto records found on this site.");
    const tabs = JSON.parse(get("tabs") || "[]");
    const meta = JSON.parse(get("tab_metadata") || "{}");
    const checklists = tabs.filter(
      (t) => meta[t] === "todo" || meta[t]?.type === "todo",
    );
    const items = [];
    for (const [name, list] of Object.entries(data)) {
      if (!Array.isArray(list)) continue;
      for (const {
        title,
        note,
        link,
        number,
        holder,
        expiry,
        isDone,
        isFavorite,
        date,
        id,
        type,
      } of list) {
        const tab =
          name === "secure"
            ? number || type === "card"
              ? "cards"
              : "secure-notes"
            : name;
        items.push({
          id: crypto.randomUUID(),
          tab,
          title: title || "",
          note: note || "",
          link: link || "",
          number,
          holder,
          expiry,
          done: !!isDone,
          star: !!isFavorite,
          date:
            new Date(date || Number(id) || Date.now()).getTime() || Date.now(),
        });
      }
    }
    download(
      await pack(
        {
          checklists,
          launch: get("default_tab"),
          tabs: [...new Set([...tabs, ...items.map((x) => x.tab)])],
          items,
          theme: get("theme"),
          music: get("music_app"),
          language: get("voice_language"),
          auto: get("auto_save_voice") === "true",
        },
        document.querySelector("input").value,
      ),
    );
    status.textContent =
      "Exported " + items.length + " records. Use Restore in Pipto settings.";
  } catch (e) {
    status.textContent = e.message;
  }
};
