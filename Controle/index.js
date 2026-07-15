import express from 'express';

const app = express();
const PORT = 3001;
// allow CORS for all origins
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});


app.post('/led/on', async (req, res) => {
    res.status(200).json({ message: 'LED is on' });
});

app.post('/led/off', async (req, res) => {
    res.status(200).json({ message: 'LED is off' });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
