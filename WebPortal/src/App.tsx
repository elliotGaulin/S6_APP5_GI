import { Container, Box, Typography, TableContainer, Paper, Table, TableBody, TableCell, TableHead, TableRow, Button, Snackbar, Alert } from "@mui/material";
import { enqueueSnackbar } from "notistack";
import React from "react";

type Beacon = {
  id: number;
  action: string;
  address: string;
  datetime: string;
};

const URL_CONTROL_SERVER = 'http://localhost:3001';
const URL_ARCHIVE_SERVER = 'http://localhost:3000';


const fetchData = async () => {
  try {
    const response = await fetch(`${URL_ARCHIVE_SERVER}/beacons`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching data:', error);
  }
}

const renderRow = (beacon: Beacon) => {
  return (
    <TableRow key={beacon.id}>
      <TableCell>{beacon.id}</TableCell>
      <TableCell>{beacon.action}</TableCell>
      <TableCell>{beacon.address}</TableCell>
      <TableCell>{beacon.datetime}</TableCell>
    </TableRow>
  );
}

export default () => {
  const [beacons, setBeacons] = React.useState<Beacon[]>([]);
  
  const renderTable = () => {
    return (

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>UUID</TableCell>
              <TableCell>DateTime</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {beacons.map(renderRow)}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  React.useEffect(() => {
    fetchData().then((data) => {
      setBeacons(data);
    });
  }, []);



  return (
    <Container maxWidth="lg" sx={{ my: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Beacon Scanner Data
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'row', gap: 2, mb: 2 }}>
        <Button variant="contained" color="primary" onClick={() => {
          fetchData().then((data) => {
            setBeacons(data);
            enqueueSnackbar('Data refreshed', { variant: 'success' });
          });
        }}>
          Refresh Data
        </Button>
        <Button variant="contained" color="success" onClick={() => {
          fetch(`${URL_CONTROL_SERVER}/led/on`, {
            method: 'POST',
          })
            .then(response => response.json())
            .then(data => {
              console.log('Success:', data);
              enqueueSnackbar('LED turned on', { variant: 'success' });
            })
            .catch((error) => {
              console.error('Error:', error);
              enqueueSnackbar('Failed to turn on LED', { variant: 'error' });
            });
        }}>
          Turn on led
        </Button>
        <Button variant="contained" color="error" onClick={() => {
          fetch(`${URL_CONTROL_SERVER}/led/off`, {
            method: 'POST',
          })
            .then(response => response.json())
            .then(data => {
              console.log('Success:', data);
              enqueueSnackbar('LED turned off', { variant: 'success' });
            })
            .catch((error) => {
              console.error('Error:', error);
              enqueueSnackbar('Failed to turn off LED', { variant: 'error' });
            });
        }}>
          Turn off led
        </Button>
      </Box>
      {renderTable()}
    </Container>
  );
};

