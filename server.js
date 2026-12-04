import express from 'express';
import path from 'node:path';
import fs from 'fs';
import { fileURLToPath } from 'node:url';
import { PORT, UPLOAD_PAGE, COMPILE_PAGE } from './homepage/serverconfig.js';
import { testIgorPackage } from './cli.js';

const __filename = fileURLToPath(import.meta.url); 
const __dirname = path.dirname(__filename); 

const app = express();

const FILE_SYSTEM_PAGE = '/cdn';
const BUILD_DIR = 'test/build';
const ORIGIN_DIR = path.join(__dirname, BUILD_DIR);

const UPLOADS_DIR = path.join(ORIGIN_DIR, 'uploads');
const PROJECT_ZIP_PATH = path.join(UPLOADS_DIR, 'project.zip');

const HomePage = path.join(__dirname, "homepage/index.html");

var DomainUrl = '';

const isObjectEmpty = (objectName) => {
    return Object.keys(objectName).length === 0
}
const pathIsDirectory = (path) => {
    return fs.statSync(path).isDirectory();
}
function getJSONDirFiles(dirpath) {
    let physicalDirPath = path.join(ORIGIN_DIR, dirpath);
    let filenameUrlDict = {};
    let files = fs.readdirSync(physicalDirPath);
    files.forEach(filename => {
        let fileurl = `${dirpath}${(!dirpath.endsWith('/')? '/' : '')}${filename}`;
        let physicalPath = path.join(physicalDirPath, filename);
        if (!fs.existsSync(physicalPath))
            return;
        let isDirectory = pathIsDirectory(physicalPath);
        let dirSlash = isDirectory? '/' : '';
        let folderIcon = isDirectory? '📁 ' : '';
        filenameUrlDict[folderIcon + filename + dirSlash] = DomainUrl + FILE_SYSTEM_PAGE + fileurl.replaceAll(' ', '%20') + dirSlash;
    });
    return filenameUrlDict;
}

const notFoundResponse = (res) => res.status(404).send("404. Not found");

// Display a JSON based file system
app.get(`${FILE_SYSTEM_PAGE}{*splat}`, (req, res, next) => {
    if (DomainUrl == '')
        DomainUrl = `${req.protocol}://${req.host}`;

    let fileurl = req.path.replace(FILE_SYSTEM_PAGE, '');
    let physicalPath = path.join(ORIGIN_DIR + fileurl);
    physicalPath = physicalPath.replaceAll('%20', ' ');
    if (!fs.existsSync(physicalPath))
        return notFoundResponse(res);
    
    if (pathIsDirectory(physicalPath)) {
        const JSONfiles = getJSONDirFiles(fileurl);
        let response = 'empty directory.';
        if (!isObjectEmpty(JSONfiles)) {
            response = JSONfiles;
        }
        return res.status(200).json(response);
    }
    res.download(physicalPath, err => {
        if (!err) return;
        if (err.status !== 404) return next(err);

        return notFoundResponse(res);
    });
});

app.get("/", (req, res) => {
    res.sendFile(HomePage);
})

app.post(UPLOAD_PAGE, (req, res) => {
    console.log("upload received!");
    
    const filename = req.headers['x-file-name'] ?? "unnamed.zip";

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const writeStream = fs.createWriteStream(PROJECT_ZIP_PATH);

    req.pipe(writeStream);

    writeStream.on('finish', () => {
        res.send({ message: 'Zip received and saved!' });
        console.log("zip saved!" + ` at ${PROJECT_ZIP_PATH}` + ` (original: ${filename})`);
    });

    writeStream.on('error', (err) => {
        res.status(500).send({ error: err.message });
        console.error("couldn't save zip!\nreason: " + err.message);
    });
});

app.post(COMPILE_PAGE, async (req, res) => {
    console.log("request to compile!");

    if (!fs.existsSync(PROJECT_ZIP_PATH)) {
        console.error("project.zip not found at uploads/");
        return res.status(500).send("Tried to compile a non-existant project (uploads/project.zip not found)");
    }
    
    // Server events headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    console.log("[Server] Igor start");
    // Where all the magic happens
    let compiledZipFilename = await testIgorPackage(
        (newMessage) => {
            sendEvent({ status: 'stdout', message: newMessage });
        },
        (stopMessage) => {
            console.log(compiledZipFilename);
            sendEvent({ status: 'stdout', message: stopMessage });
            sendEvent({ status: 'done', downloadUrl: `${FILE_SYSTEM_PAGE}/output/${compiledZipFilename}` });
            res.end();
            console.log("[Server] Igor done");
        }
    );
});

app.use(FILE_SYSTEM_PAGE, express.static(BUILD_DIR));
app.use(express.static(path.join(__dirname, 'homepage')));

// Show 404 error on any other pages
app.get('/{*splat}', (req, res) => {
    notFoundResponse(res);
});

// Start server
app.listen(PORT, () => {
    console.log(`Listening to port ${PORT}` + ` http://localhost:${PORT}`);
});
