import { PORT, UPLOAD_PAGE } from './serverconfig.js';

const importButton = document.getElementById("importButton");

async function importProjectZip() {
    console.log("Import start");

    const fileInput = document.getElementById('zipInput');
    if (fileInput.files.length == 0) {
        console.warn("No file was passed to import");
        return;
    }

    const response = await fetch(`http://localhost:${PORT}${UPLOAD_PAGE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/zip', 'X-File-Name': fileInput.files[0].name },
        body: fileInput.files[0]
    });

    const result = await response.json();
    console.log(`${JSON.stringify(result)}`);
}

importButton.addEventListener('click', importProjectZip);