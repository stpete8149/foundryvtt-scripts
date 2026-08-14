const { DialogV2 } = foundry.applications.api;

const combat = game.combat;

if (!combat) {
  return ui.notifications.warn("Create or activate a combat first.");
}

const actors = new Map();

const content = `
  <div style="display:flex; flex-direction:column; gap:10px;">
    <div
      class="actor-drop-zone"
      style="
        min-height:120px;
        border:2px dashed #777;
        border-radius:6px;
        padding:20px;
        display:flex;
        align-items:center;
        justify-content:center;
        text-align:center;
      "
    >
      Drag Actors here from the Actors directory
    </div>

    <div class="actor-list">
      <em>No actors added yet.</em>
    </div>
  </div>
`;

const result = await DialogV2.wait({
  window: {
    title: "Add Actors to Combat"
  },

  content,

  buttons: [
    {
      action: "cancel",
      label: "Cancel"
    },
    {
      action: "add",
      label: "Add to Combat",
      default: true,
      callback: () => [...actors.values()]
    }
  ],

  rejectClose: false,

  render: (event, dialog) => {
    const root = dialog.element;
    const dropZone = root.querySelector(".actor-drop-zone");
    const actorList = root.querySelector(".actor-list");

    function renderActors() {
      if (!actors.size) {
        actorList.innerHTML = "<em>No actors added yet.</em>";
        return;
      }

      actorList.innerHTML = "";

      for (const actor of actors.values()) {
        const row = document.createElement("div");

        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.gap = "8px";
        row.style.marginBottom = "5px";

        const img = document.createElement("img");
        img.src = actor.img;
        img.width = 36;
        img.height = 36;
        img.style.objectFit = "cover";

        const name = document.createElement("span");
        name.textContent = actor.name;

        row.append(img, name);
        actorList.append(row);
      }
    }

    dropZone.addEventListener("dragover", event => {
      event.preventDefault();
    });

    dropZone.addEventListener("drop", async event => {
      event.preventDefault();

      try {
        const data = TextEditor.getDragEventData(event);

        console.log("Dropped Foundry data:", data);

        if (data.type !== "Actor") {
          return ui.notifications.warn(
            `Dropped document is ${data.type}, not an Actor.`
          );
        }

        const actor = await Actor.fromDropData(data);

        if (!actor) {
          return ui.notifications.warn(
            "Foundry could not resolve that Actor."
          );
        }

        actors.set(actor.id, actor);

        console.log("Added actor:", actor);

        renderActors();
      }
      catch (error) {
        console.error("Actor drop failed:", error);
        ui.notifications.error(
          "Actor drop failed. See browser console."
        );
      }
    });
  }
});

if (!Array.isArray(result) || !result.length) return;

const existingActorIds = new Set(
  combat.combatants
    .map(c => c.actorId ?? c.actor?.id)
    .filter(Boolean)
);

const toAdd = result.filter(
  actor => !existingActorIds.has(actor.id)
);

if (!toAdd.length) {
  return ui.notifications.warn(
    "All dropped Actors are already in this combat."
  );
}

console.log("Creating tokenless combatants for:", toAdd);

try {
  await combat.createEmbeddedDocuments(
    "Combatant",
    toAdd.map(actor => ({
      actorId: actor.id
    }))
  );

  ui.notifications.info(
    `Added ${toAdd.length} Actor${toAdd.length === 1 ? "" : "s"} to combat.`
  );
}
catch (error) {
  console.error("Creating combatants failed:", error);
  ui.notifications.error(
    "Could not create the combatants. See browser console."
  );
}
