/**
 * Account deletion (option `accountDeletion`): a block at the bottom of the
 * settings opens a short survey, then a confirmation where the user types a
 * word; the account is closed at once and its data erased after
 * `ACCOUNT_DELETION_GRACE_DAYS` (the server's job).
 */

/**
 * The typed word unlocks the button: the word of the user's language
 * (SUPPRIMER, DELETE…), spaces around and case left aside, since a phone
 * keyboard capitalises the first letter.
 */
export const confirmationMatches = (typed: string, word: string): boolean =>
  typed.trim().toLocaleLowerCase() === word.trim().toLocaleLowerCase() &&
  word.trim() !== '';

/** What the server answered, for the page shown after the deletion. */
export interface DeletedAccount {
  contact: string | null;
}

const KEY = 'account-deletion';

/**
 * The answer, handed from the settings to the « account deleted » page. Kept
 * in the tab's session storage: logging out reloads the page. The page also
 * reads well without it (storage refused, or opened in another tab).
 */
export const deletionStore = {
  set: (deletion: DeletedAccount) => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(deletion));
    } catch {
      // storage refused: the page says it without the address
    }
  },
  get: (): DeletedAccount | null => {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (!saved) return null;
      const { contact } = JSON.parse(saved) as DeletedAccount;
      return { contact };
    } catch {
      return null;
    }
  },
};
