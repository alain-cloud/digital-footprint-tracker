import { inventory, scanFile } from "./inbox";
self.onmessage = async ({ data }) => {
  const index = inventory(data.address, data.sites);
  let done = 0,
    errors = 0;
  for (const file of data.files as File[]) {
    try {
      if (!/\.(eml|mbox)$/i.test(file.name)) throw Error();
      await scanFile(file, /\.mbox$/i.test(file.name), index.add);
    } catch {
      errors++;
    }
    self.postMessage({ done: ++done, errors });
  }
  self.postMessage({ done, errors, items: [...index.records.values()] });
};
