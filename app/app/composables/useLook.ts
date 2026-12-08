// The look chooser's state (components/LookChooser.vue): which look this device keeps ('daily' for none), and today's
// look. public/look.js has already applied the look before the page painted; this reads what it set once the app has
// mounted (the server can't know either), and applies a new choice at once. The choice lives only in this browser's
// storage and is never sent anywhere. The DOM and storage access is kept here, out of the component.
import { isLookId, LOOK_IDS, LOOK_STORAGE_KEY, type LookChoice, type LookId } from '#shared/constants/looks';
import { logDebug } from '#shared/utils/log';

// The look this device has kept, if storage allows and holds one.
function readKept(): LookId | null {
  try {
    const kept = window.localStorage.getItem(LOOK_STORAGE_KEY);
    return isLookId(kept) ? kept : null;
  } catch {
    // Storage blocked by a privacy setting: nothing kept, and the look of the day applies.
    return null;
  }
}

// Keeps a look on this device, or forgets it ('daily').
function writeKept(choice: LookChoice): void {
  try {
    if (choice === 'daily') {
      window.localStorage.removeItem(LOOK_STORAGE_KEY);
    } else {
      window.localStorage.setItem(LOOK_STORAGE_KEY, choice);
    }
  } catch {
    // Storage blocked: the choice still applies to this page, it just isn't remembered.
    logDebug('The look chooser couldn\'t save its choice; storage is blocked.');
  }
}

/**
 * The look chooser's state and its one action.
 * @returns Whether it's ready (mounted), the current choice, today's look, and `choose`.
 */
export function useLook() {
  const ready = ref(false);
  const choice = ref<LookChoice>('daily');
  // What public/look.js worked out from the visitor's date; the first look if the script didn't run.
  const today = ref<LookId>(LOOK_IDS[0]);

  onMounted(() => {
    const root = document.documentElement;
    if (isLookId(root.dataset.lookToday)) {
      today.value = root.dataset.lookToday;
    }
    choice.value = readKept() ?? 'daily';
    ready.value = true;
  });

  /**
   * Applies a choice at once and remembers it on this device.
   * @param next - A look to keep, or 'daily' to follow the look of the day again.
   */
  function choose(next: LookChoice): void {
    choice.value = next;
    writeKept(next);
    document.documentElement.dataset.layout = next === 'daily' ? today.value : next;
  }

  return { choice: readonly(choice), choose, ready: readonly(ready), today: readonly(today) };
}
