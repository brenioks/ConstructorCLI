import { PORT, UPLOAD_PAGE } from './serverconfig.js';

const importButton = document.getElementById("importButton");
const fileInput = document.getElementById('zipInput');

importButton.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;

    console.log("Import start");
    importButton.disabled = true;

    try {
        const response = await fetch(`http://localhost:${PORT}${UPLOAD_PAGE}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/zip', 'X-File-Name': fileInput.files[0].name },
            body: fileInput.files[0]
        });

        if (!response.ok) throw new Error('Upload failed');

        const result = await response.json();
        console.log(`${JSON.stringify(result)}`);
    } catch (err) {
        console.error(err);
    }

    importButton.disabled = false;
})