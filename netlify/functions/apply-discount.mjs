import { codeIsFree, json, readJson } from '../lib/entries.mjs';

// Only for showing the free player on the form. save-entry checks the code again.
export default async req => json({ valid: await codeIsFree((await readJson(req)).code) });
