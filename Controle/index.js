import express from 'express';
import coap from 'coap';

const esp32IP = '192.168.0.13'; // Replace with the actual IP address of your ESP32 device

const coapLightUrl = `coap://${esp32IP}/light`;


const app = express();
const PORT = 3001;
// allow CORS for all origins
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});


app.post('/led/on', async (req, res) => {


    const reqCoap = coap.request({
        hostname: esp32IP,
        port: 5683,
        pathname: '/light',
        method: 'PUT',
    });


    reqCoap.setOption('Content-Format', 'text/plain');
    reqCoap.write('1');

    reqCoap.on('error', (err) => {
        console.error(`Error sending request to CoAP server: ${err.message}`);
        res.status(500).json({ message: 'Failed to send request to CoAP server' });
    });

    reqCoap.on('response', (coapRes) => {
        if (coapRes.code === '2.05') {
            console.log('Response from CoAP server:', 'Code:', coapRes.code, 'Payload:', coapRes.payload.toString());
            res.status(200).json({ message: 'LED is on' });
            return;
        }
        res.status(500).json({ message: 'Failed to turn on LED' });

    });
    reqCoap.end();
});

app.post('/led/off', async (req, res) => {

    const reqCoap = coap.request({
        hostname: esp32IP,
        port: 5683,
        pathname: '/light',
        method: 'PUT',
    });

    reqCoap.setOption('Content-Format', 'text/plain');
    reqCoap.write('0');

    reqCoap.on('response', (coapRes) => {
        console.log('Response from CoAP server:', 'Code:', coapRes.code, 'Payload:', coapRes.payload.toString());
        if (coapRes.code === '2.05') {
            res.status(200).json({ message: 'LED is off' });
            return;
        }
        res.status(500).json({ message: 'Failed to turn off LED' });

    });

    reqCoap.on('error', (err) => {
        console.error(`Error sending request to CoAP server: ${err.message}`);
        res.status(500).json({ message: 'Failed to send request to CoAP server' });
    });
    reqCoap.end();
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
