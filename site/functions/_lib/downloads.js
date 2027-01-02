// The Drive folder of each free download. Kept here, on the server, so the link only reaches someone who followed
// ROMMUSER on SoundCloud (see ./soundcloud.js). New free download: add its slug and public Drive folder here.
// An empty link means the page is up but the track isn't out yet: followers are told to come back on release day.
export const DOWNLOADS = {
  addicted: 'https://drive.google.com/drive/folders/15vW4GPa4QaCHcv9D1JoMRGGTgqFHe9CM?usp=sharing',
  mirage: 'https://drive.google.com/drive/folders/1y0IyeHfIuhDDXirE6RkOrrbTLHJ_u0NE?usp=sharing',
  faded: 'https://drive.google.com/drive/folders/17z5niS1gybhc6WJzzsoagTGD0579FQHv?usp=sharing',
  'tastes-good-x-ballo': 'https://drive.google.com/drive/folders/192AdtnnGe4qSSV5Thi-mj1ZZ7w5g0FJa?usp=sharing', // opens Fri 08/01/2027 (RELEASES)
};

// Release day (Costa Rica) of a download that isn't out yet. Before it the link stays locked even if the folder is set.
export const RELEASES = {
  'tastes-good-x-ballo': '2027-01-08',
};

export const todayInCostaRica = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(now);

// Open only when its day has come and its Drive folder is set.
export const isAvailable = (slug, today = todayInCostaRica(), folders = DOWNLOADS) =>
  Object.hasOwn(folders, slug) && !!folders[slug] && !(RELEASES[slug] && today < RELEASES[slug]);
