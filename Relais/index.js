const net = require('net');
const mqtt = require('mqtt');

const mqttClient = mqtt.connect('mqtt://127.0.0.1');
// Create a TCP server
const server = net.createServer((socket) => {
    // 'socket' is the client connection - an instance of net.Socket

    console.log(`Client connected: ${socket.remoteAddress}:${socket.remotePort}`);

    // Set encoding
    socket.setEncoding('utf8');

    // Handle data from client
    socket.on('data', (data) => {
        console.log(`Received from client: ${data}`);

        // Publish the received data to the MQTT topic
        let topic = data.split('/')[0]

        // Get the current date and time
        let datetime = new Date().toISOString();
        let payload = data.split('/')[1] + " " + datetime;
        mqttClient.publish(`beacon/${topic}`, payload, (err) => {
            if (err) {
                console.error(`Failed to publish to MQTT: ${err.message}`);
            }
        })
    });

    // Handle client disconnection
    socket.on('end', () => {
        console.log('Client disconnected');
    });

    // Handle socket errors
    socket.on('error', (err) => {
        console.error(`Socket error: ${err.message}`);
    });

    // Send a welcome message to the client
    socket.write('Welcome to the TCP server!\n');
});

// Start the server on port 8080
server.listen(8080, '192.168.0.12', () => {
    console.log('Server listening on port 8080');
});

// Handle server errors
server.on('error', (err) => {
    console.error(`Server error: ${err.message}`);
});

mqttClient.on('connect', () => {
    console.log('Connected to MQTT broker');
});

process.on('SIGINT', () => {
    console.log('Shutting down server...');
    server.close();
    mqttClient.end();
})