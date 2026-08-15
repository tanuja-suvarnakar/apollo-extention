document.addEventListener("DOMContentLoaded", () => {
  const modeItems = document.getElementById("modeItems");
  const modePages = document.getElementById("modePages");
  const itemsInput = document.getElementById("itemsInput");
  const pagesInput = document.getElementById("pagesInput");
  const statusEl = document.getElementById("status");
  const exportBtn = document.getElementById("exportBtn");
  const cancelBtn = document.getElementById("cancelBtn");

  // ---- radio ke hisaab se ek input enable, doosra disable ----
  function updateModeUI() {
    if (modeItems.checked) {
      itemsInput.disabled = false;
      itemsInput.classList.remove("dim");
      pagesInput.disabled = true;
      pagesInput.classList.add("dim");
    } else {
      pagesInput.disabled = false;
      pagesInput.classList.remove("dim");
      itemsInput.disabled = true;
      itemsInput.classList.add("dim");
    }
  }

  modeItems.addEventListener("change", updateModeUI);
  modePages.addEventListener("change", updateModeUI);
  updateModeUI();

  cancelBtn.addEventListener("click", () => window.close());

  // ---- Export button ----
  exportBtn.addEventListener("click", async () => {
    statusEl.textContent = "";

    const mode = modeItems.checked ? "items" : "pages";
    const targetItems = parseInt(itemsInput.value, 10) || 0;
    const targetPages = parseInt(pagesInput.value, 10) || 0;

    if (mode === "items") {
      if (!targetItems || targetItems <= 0) {
        statusEl.textContent = "Please enter a valid items count.";
        itemsInput.focus();
        return;
      }
    } else {
      if (!targetPages || targetPages <= 0) {
        statusEl.textContent = "Please enter a valid pages count.";
        pagesInput.focus();
        return;
      }
    }

    exportBtn.disabled = true;
    exportBtn.textContent = "Exporting...";

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.scripting
      .executeScript({
        target: { tabId: tab.id },
        args: [mode, targetItems, targetPages],
        func: async (mode, targetItems, targetPages) => {
          // ============= CODE JO PAGE KE ANDAR CHALEGA =============

          // Helpers
          function sleep(ms) {
            return new Promise(r => setTimeout(r, ms));
          }

          async function autoScroll() {
            for (let i = 0; i < 5; i++) {
              window.scrollBy(0, 1200);
              await sleep(500);
            }
            window.scrollTo(0, 0);
          }

          // Sirf PROGRESS overlay (inputs popup me hi le liye)
          function createProgressOverlay(mode, targetItems, targetPages) {
            let stopRequested = false;

            const backdrop = document.createElement("div");
            Object.assign(backdrop.style, {
              position: "fixed",
              inset: "0",
              background: "rgba(0,0,0,0.45)",
              zIndex: "9999999",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            });

            const modal = document.createElement("div");
            Object.assign(modal.style, {
              background: "#fff",
              borderRadius: "8px",
              padding: "24px 32px",
              width: "380px",
              maxWidth: "95%",
              boxShadow: "0 8px 20px rgba(0,0,0,0.15)",
              fontFamily: "Arial, sans-serif",
              color: "#333",
              textAlign: "center",
              position: "relative"
            });

            // Circle
            const circle = document.createElement("div");
            Object.assign(circle.style, {
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              margin: "0 auto 16px",
              background: "conic-gradient(#ff5a5f 0deg, #ff5a5f 0deg, #f3f3f3 0deg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            });

            const innerCircle = document.createElement("div");
            Object.assign(innerCircle.style, {
              width: "70px",
              height: "70px",
              borderRadius: "50%",
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "18px",
              fontWeight: "bold",
              color: "#333"
            });

            const percentText = document.createElement("span");
            percentText.textContent = "0%";

            innerCircle.appendChild(percentText);
            circle.appendChild(innerCircle);

            const itemsText = document.createElement("div");
            itemsText.textContent = "0 items exported...";
            Object.assign(itemsText.style, {
              fontSize: "14px",
              marginBottom: "6px"
            });

            const infoText = document.createElement("div");
            infoText.textContent =
              "Feel free to multitask while exporting, but please keep this tab open.";
            Object.assign(infoText.style, {
              fontSize: "11px",
              color: "#777",
              marginBottom: "14px"
            });

            const buttonsRow = document.createElement("div");
            Object.assign(buttonsRow.style, {
              display: "flex",
              justifyContent: "flex-end"
            });

            const stopBtn = document.createElement("button");
            stopBtn.textContent = "Stop & Download";
            Object.assign(stopBtn.style, {
              padding: "6px 16px",
              fontSize: "12px",
              borderRadius: "16px",
              border: "none",
              background: "#ff5a5f",
              color: "#fff",
              cursor: "pointer"
            });

            buttonsRow.appendChild(stopBtn);

            modal.appendChild(circle);
            modal.appendChild(itemsText);
            modal.appendChild(infoText);
            modal.appendChild(buttonsRow);
            backdrop.appendChild(modal);
            document.body.appendChild(backdrop);

            // --------- PROGRESS CALC ----------
            function internalUpdate(doneItems, currentPage) {
              let pct = 0;
              let mainText = "";

              if (mode === "items") {
                // items mode
                const total = Math.max(1, targetItems || doneItems || 1);
                pct = Math.round((doneItems * 100) / total);

                mainText = `${doneItems}/${total} items exported...`;
                if (currentPage) mainText += ` (page ${currentPage})`;
              } else {
                // pages mode
                const totalPages = Math.max(1, targetPages || 1);
                // start 0 se -> 0% jab tak currentPage 0 hai
                const pageNum = Math.min(currentPage || 0, totalPages);
                pct = Math.round((pageNum * 100) / totalPages);

                mainText = `${doneItems} items exported...`;
                if (currentPage)
                  mainText += ` (page ${pageNum}/${totalPages})`;
              }

              // clamp 0–100
              if (pct > 100) pct = 100;
              if (pct < 0) pct = 0;

              percentText.textContent = `${pct}%`;
              const angle = pct * 3.6;
              circle.style.background =
                `conic-gradient(#ff5a5f 0deg, #ff5a5f ${angle}deg, #f3f3f3 ${angle}deg)`;

              itemsText.textContent = mainText;
            }

            function finish(doneItems) {
              internalUpdate(
                doneItems,
                mode === "pages" ? targetPages : undefined
              );
              infoText.textContent = "Finished. Preparing download...";
              stopBtn.disabled = true;
              stopBtn.style.opacity = "0.6";
              setTimeout(() => {
                if (backdrop.parentNode)
                  backdrop.parentNode.removeChild(backdrop);
              }, 2000);
            }

            stopBtn.onclick = () => {
              stopRequested = true;
              stopBtn.disabled = true;
              stopBtn.textContent = "Stopping...";
              stopBtn.style.opacity = "0.6";
            };

            // START: 0% (page 0)
            internalUpdate(0, 0);

            return {
              updateProgress: internalUpdate,
              finish,
              isStopRequested: () => stopRequested
            };
          }

          // ---------- MAIN SCRAPING ----------
   // ---------- MAIN SCRAPING ----------
const ui = createProgressOverlay(mode, targetItems, targetPages);
const { updateProgress, finish, isStopRequested } = ui;

const NEXT_BUTTON_SELECTOR =
  'button[aria-label*="Next"],button[aria-label*="next"],[data-testid*="pagination-next"]';

const allPeople = [];
const orgMap = {};
let exportedCount = 0;
let page = 0;
const MAX_PAGES_SAFETY = 200;

while (!isStopRequested() && page < MAX_PAGES_SAFETY) {
  // safety check before loading next page
  if (mode === "items" && exportedCount >= targetItems) break;
  if (mode === "pages" && page >= targetPages) break;

  page += 1;
  await autoScroll();

  // --------- IDs collect + LIMIT by remaining items ----------
  let ids = Array.from(
    document.querySelectorAll("a[href*='/people/']")
  ).map(a => a.href.split("/people/")[1].split("?")[0]);

  // unique
  ids = [...new Set(ids)];

  // Agar mode = items hai to sirf utne hi IDs lo jitne aur chahiye
  if (mode === "items" && targetItems > 0) {
    const remaining = targetItems - exportedCount;   // kitne aur chahiye
    if (remaining <= 0) break;

    if (ids.length > remaining) {
      ids = ids.slice(0, remaining);                // sirf pehle 'remaining' rows
    }
  }

  if (ids.length === 0) {
    if (page === 1 && exportedCount === 0) {
      alert("❌ No visible rows found.");
    }
    break;
  }

  const peopleRes = await fetch(
    "https://app.apollo.io/api/v1/mixed_people/search",
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        person_ids: ids,
        page: 1,
        per_page: ids.length
      })
    }
  );

  if (!peopleRes.ok) {
    alert("Error fetching people: " + peopleRes.status);
    break;
  }

  const peopleData = await peopleRes.json();

  if (!peopleData.people || peopleData.people.length === 0) {
    if (page === 1 && exportedCount === 0) {
      alert("❌ No people data.");
    }
    break;
  }

  // Ab sirf limited people add honge (jitne ids bheje the)
  allPeople.push(...peopleData.people);
  exportedCount = allPeople.length;

  updateProgress(exportedCount, page);

  const orgIds = [
    ...new Set(
      peopleData.people
        .map(p => p.organization_id)
        .filter(id => id && !orgMap[id])
    )
  ];

  if (orgIds.length > 0) {
    const orgResults = await Promise.all(
      orgIds.map(id =>
        fetch(`https://app.apollo.io/api/v1/organizations/${id}`, {
          credentials: "include"
        })
          .then(res => res.json())
          .then(data => ({ id, org: data.organization }))
          .catch(() => null)
      )
    );

    orgResults.forEach(item => {
      if (item && item.org) {
        orgMap[item.id] = item.org;
      }
    });
  }

  // Items mode: agar target reach ho gaya to yahin ruk jao
  if (mode === "items" && exportedCount >= targetItems) break;
  if (isStopRequested()) break;

  const nextBtn = document.querySelector(NEXT_BUTTON_SELECTOR);
  if (
    !nextBtn ||
    nextBtn.disabled ||
    nextBtn.getAttribute("aria-disabled") === "true"
  ) {
    break;
  }

  nextBtn.click();
  await sleep(3000);
}
          if (allPeople.length === 0) {
            finish(0);
            return 0;
          }

          // ---------- Build CSV ----------
          let csv =
            "Name,Title,Company,Person LinkedIn,Company LinkedIn,Company Domain,Email,Location,Employees,Industry,Keywords\n";

          allPeople.forEach(p => {
            const org = orgMap[p.organization_id] || p.account || {};

            const location = [p.city, p.state, p.country]
              .filter(Boolean)
              .join(", ");

            let rawDomain =
              org.domain || org.primary_domain || org.website_url || "";
            let cleanDomain = rawDomain
              .replace(/^https?:\/\//, "")
              .replace(/^www\./, "")
              .split("/")[0];

            const row = [
              p.name || "",
              p.title || "",
              org.name || p.organization_name || "",
              p.linkedin_url || "",
              org.linkedin_url || org.linkedin || "",
              cleanDomain || "",
              p.email || "",
              location,
              org.estimated_num_employees || "",
              (org.industries || []).join(" | "),
              (org.keywords || []).join(" | ")
            ]
              .map(val => `"${String(val).replace(/"/g, '""')}"`)
              .join(",");

            csv += row + "\n";
          });

          const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;"
          });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = "apollo_full_visible_export.csv";
          link.click();

          finish(allPeople.length);
          return allPeople.length;
        }
      })
      .then(results => {
        const exportedCount =
          results && results[0] ? results[0].result : 0;
        exportBtn.textContent = exportedCount
          ? `Exported ${exportedCount}`
          : "No rows";
        setTimeout(() => {
          exportBtn.textContent = "Export";
          exportBtn.disabled = false;
        }, 2000);
      })
      .catch(err => {
        console.error(err);
        statusEl.textContent = "Error – see console in page.";
        exportBtn.textContent = "Error";
        setTimeout(() => {
          exportBtn.textContent = "Export";
          exportBtn.disabled = false;
        }, 2000);
      });
  });
});