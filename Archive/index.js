import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import mqtt from 'mqtt';
import fs from 'fs';
import express from 'express';

if (!fs.existsSync('./database.sqlite')) {
    fs.writeFileSync('./database.sqlite', '');
}

const db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
});

// Create the beacon table if it doesn't exist
await db.exec(`CREATE TABLE IF NOT EXISTS beacon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT,
    address TEXT,
    datetime TEXT
)`);

const mqttClient = mqtt.connect('mqtt://127.0.0.1');

mqttClient.on('connect', () => {
    console.log('Connected to MQTT broker');

    mqttClient.subscribe('beacon/#', (err) => {
        if (err) {
            console.error(`Failed to subscribe to MQTT topic: ${err.message}`);
        }
    });
});

mqttClient.on('message', (topic, message) => {
    console.log(`Received message from MQTT topic ${topic}: ${message.toString()}`);
    let action = topic.split('/')[1];
    let address = message.toString().split(' ')[0];
    let datetime = message.toString().split(' ')[1];

    // Insert the received data
    db.run('INSERT INTO beacon (action, address, datetime) VALUES (?, ?, ?)', [action, address, datetime], (err) => {
        if (err) {
            console.error(`Failed to insert beacon data into database: ${err.message}`);
        }
    });
});

process.on('SIGINT', async () => {
    console.log('Shutting down server...');
    mqttClient.end();
    process.exit();
    await db.close();
});

const app = express();
const PORT = 3000;
// allow CORS for all origins
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});

app.get('/beacons', async (req, res) => {
    try {
        const beacons = await db.all('SELECT * FROM beacon ORDER BY datetime DESC');
        res.json(beacons);
    } catch (err) {
        console.error(`Failed to retrieve beacons from database: ${err.message}`);
        res.status(500).send('Internal Server Error');
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
