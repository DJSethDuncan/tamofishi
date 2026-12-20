// Saves a tank file. Native apps (Capacitor) can't follow a download link, so
// there the file is written to the cache dir and handed to the share sheet
// (Save to Files, AirDrop, Messages); the browser and Electron keep the download.
const tankFileName = (name) => `Tamofishi-${(name.trim() || 'my-tank').replace(/[\\/:*?"<>|]/g, '-')}.json`;

const shareTankFile = async ({ Filesystem, Share }, fileName, json) => {
  const { uri } = await Filesystem.writeFile({ path: fileName, data: json, directory: 'CACHE', encoding: 'utf8' });
  try {
    await Share.share({ title: fileName, files: [uri] });
  } catch (err) {
    if (!/cancel/i.test(err && err.message)) throw err;
  }
};

const downloadTankFile = (fileName, json) => {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
};

const exportTank = (name, data) => {
  const fileName = tankFileName(name);
  const json = JSON.stringify(data, null, 2);
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) return shareTankFile(cap.Plugins, fileName, json);
  downloadTankFile(fileName, json);
  return Promise.resolve();
};
