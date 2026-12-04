const { createExtractorFromFile } = require('node-unrar-js');
(async () => {
  const ex = await createExtractorFromFile({ filepath: process.argv[2], targetPath: process.argv[3] });
  const r = ex.extract();
  for (const f of r.files) console.log(f.fileHeader.name, f.fileHeader.unpSize);
})();
