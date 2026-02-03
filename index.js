const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const AdmZip = require('adm-zip');

const app = express();
const port = 3010;

// Set up multer for file uploads
const upload = multer({ dest: 'uploads/' });

// Serve static files
app.use(express.static('public'));

// Route for uploading EPUB
app.post('/upload', upload.single('epub'), async (req, res) => {
  if (!req.file) {
    return res.status(400).send('No file uploaded.');
  }

  const inputPath = req.file.path;
  const outputPath = path.join('processed', req.file.originalname);

  try {
    // Unzip the EPUB
    const zip = new AdmZip(inputPath);
    const extractPath = path.join('temp', req.file.filename);
    zip.extractAllTo(extractPath, true);

    // Path to container.xml
    const containerPath = path.join(extractPath, 'META-INF', 'container.xml');

    if (fs.existsSync(containerPath)) {
      // Read the file
      let content = fs.readFileSync(containerPath, 'utf8');
      const lines = content.split('\n');

      // Check if first line is empty
      if (lines[0].trim() === '') {
        // Remove the first line
        lines.shift();
        content = lines.join('\n');
        // Write back
        fs.writeFileSync(containerPath, content);
      }
    }

    // Re-zip
    const newZip = new AdmZip();
    newZip.addLocalFolder(extractPath);
    newZip.writeZip(outputPath);

    // Clean up temp
    fs.removeSync(extractPath);
    fs.unlinkSync(inputPath);

    // Send the processed file
    res.download(outputPath, req.file.originalname, (err) => {
      if (err) {
        console.error(err);
      }
      fs.unlinkSync(outputPath); // Delete after download
    });

  } catch (error) {
    console.error(error);
    res.status(500).send('Error processing the file.');
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});