import { config } from "../../package.json";
import { getString } from "../utils/locale";
import { messageWindow, renameSelectedItems, renameItem } from "./rename";

function example(
  target: any,
  propertyKey: string | symbol,
  descriptor: PropertyDescriptor
) {
  const original = descriptor.value;
  descriptor.value = function (...args: any) {
    try {
      ztoolkit.log(`Calling example ${target.name}.${String(propertyKey)}`);
      return original.apply(this, args);
    } catch (e) {
      ztoolkit.log(`Error in example ${target.name}.${String(propertyKey)}`, e);
      throw e;
    }
  };
  return descriptor;
}

export class BasicExampleFactory {
  @example
  static registerPrefs() {
    return Zotero.PreferencePanes.register({
      pluginID: config.addonID,
      id: `${config.addonRef}-preferences`,
      src: rootURI + "chrome/content/preferences.xhtml",
      label: getString(`${config.addonRef}-prefs-title`),
      image: rootURI + "chrome/content/icons/favicon.png",
    });
  }
}

export class KeyExampleFactory {
  private static shortcutCallback:
    | ((event: KeyboardEvent, options: any) => void)
    | null = null;

  @example
  static registerRenameShortcuts() {
    if (this.shortcutCallback) {
      ztoolkit.Keyboard.unregister(this.shortcutCallback);
      this.shortcutCallback = null;
    }
    if (!Zotero.Prefs.get("pdfrename.shortcut.enable")) {
      messageWindow(`Shortcut off`, "default");
      return;
    }
    const modSet =
      Zotero.Prefs.get("pdfrename.shortcut.modifiers")?.toString() ?? "accel";
    const keySet =
      Zotero.Prefs.get("pdfrename.shortcut.key")?.toString() ?? "D";
    const target = `${modSet},${keySet}`.toLowerCase();
    messageWindow(`Shortcut on: ${modSet}+${keySet}`, "success");
    this.shortcutCallback = (_event: KeyboardEvent, options: any) => {
      if (options.type !== "keyup" || !options.keyboard) return;
      if (options.keyboard.equals(target)) {
        addon.hooks.renameSelectedItems();
      }
    };
    ztoolkit.Keyboard.register(this.shortcutCallback);
  }
}

export class UIExampleFactory {
  @example
  static registerRightClickMenuItemRename() {
    const menuIcon = rootURI + "chrome/content/icons/favicon@0.5x.png";
    const menuId = `${config.addonRef}-itemmenu-renamePDF`;

    const inject = (win: Window) => {
      const doc = win.document;
      const popup = doc.getElementById("zotero-itemmenu");
      if (!popup) return;
      if (doc.getElementById(menuId)) return;
      addon.data.ztoolkit.UI.appendElement(
        {
          tag: "menuitem",
          id: menuId,
          attributes: {
            label: getString(`${config.addonRef}-menuitem-renamePDF`),
            class: "menuitem-iconic",
            image: menuIcon,
          },
          listeners: [
            {
              type: "command",
              listener: () => addon.hooks.renameSelectedItems(),
            },
          ],
        },
        popup
      );
    };

    for (const win of Zotero.getMainWindows()) {
      inject(win);
    }
    ztoolkit.basicOptions.listeners.callbacks.onMainWindowLoad.add(inject);
  }
}

export class AutoRenameFactory {
  private static observerID: string | null = null;

  @example
  static registerAutoRenameObserver() {
    if (this.observerID) {
      Zotero.Notifier.unregisterObserver(this.observerID);
      this.observerID = null;
    }

    const notifierCallback = {
      notify: async function (
        event: string,
        type: string,
        ids: string[] | number[],
        extraData: any
      ) {
        if (event === "modify" && type === "item") {
          const autoRenameEnabled = Zotero.Prefs.get("pdfrename.autoRename.enable");
          if (!autoRenameEnabled) return;

          for (const id of ids) {
            const item = Zotero.Items.get(id);
            if (item && item.isRegularItem()) {
              await renameItem(item);
            }
          }
        }
      },
    };

    this.observerID = Zotero.Notifier.registerObserver(
      notifierCallback,
      ["item"],
      config.addonRef + "-autorename"
    );
  }

  @example
  static unregisterAutoRenameObserver() {
    if (this.observerID) {
      Zotero.Notifier.unregisterObserver(this.observerID);
      this.observerID = null;
    }
  }
}
