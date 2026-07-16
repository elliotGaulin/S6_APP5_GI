/*
   Based on Neil Kolban example for IDF: https://github.com/nkolban/esp32-snippets/blob/master/cpp_utils/tests/BLE%20Tests/SampleScan.cpp
   Ported to Arduino ESP32 by Evandro Copercini
   Changed to a beacon scanner to report iBeacon, EddystoneURL and EddystoneTLM beacons by beegee-tokyo
   Upgraded Eddystone part by Tomas Pilny on Feb 20, 2023
*/

#include <Arduino.h>

#include <BLEDevice.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include <BLEBeacon.h>
#include <vector>
#include <Wifi.h>
#include <BLEEddystoneTLM.h>

#include <WiFiUdp.h>
#include <coap-simple.h>

#define BUILTIN_LED 18 // BLUE LED on the Meteo Grove Shield

int scanTime = 5; // In seconds
BLEScan *pBLEScan;
WiFiClient client;

WiFiUDP udp;
Coap coap(udp);

bool LEDState = false;

void callback_light(CoapPacket &packet, IPAddress ip, int port)
{
  Serial.println("[CoAP] Light command received");

  char payload[packet.payloadlen + 1];

  memcpy(payload, packet.payload, packet.payloadlen);
  payload[packet.payloadlen] = '\0';

  Serial.print("Command: ");
  Serial.println(payload);

  if (strcmp(payload, "1") == 0)
  {
    LEDState = true;
  }
  else if (strcmp(payload, "0") == 0)
  {
    LEDState = false;
  }

  digitalWrite(BUILTIN_LED, LEDState ? HIGH : LOW);

  if (LEDState)
  {
    Serial.println("[CoAP] LED turned ON");
    Serial.println("[CoAP] Sending response: 1");

    Serial.println("ip: " + ip.toString());
    Serial.println("port: " + String(port));
    Serial.println("messageid: " + String(packet.messageid));
    coap.sendResponse(
        ip,
        port,
        packet.messageid,
        "1",
        1,
        COAP_CONTENT,
        COAP_TEXT_PLAIN,
        packet.token,
        packet.tokenlen);
  }
  else
  {
    coap.sendResponse(
        ip,
        port,
        packet.messageid,
        "0",
        1,
        COAP_CONTENT,
        COAP_TEXT_PLAIN,
        packet.token,
        packet.tokenlen);
  }
}

void CoAPTask(void *parameter)
{
  while (true)
  {
    coap.loop();
    vTaskDelay(10 / portTICK_PERIOD_MS);
  }
}

const char *ssid = "BBGG";
const char *password = "TechInfo123";
// Server to forward beacon info to
const char *serverIP = "192.168.0.15"; // <- replace with your target IP
const uint16_t serverPort = 8080;

struct CurrentBeacon
{
  std::string name;
  std::string address;
  unsigned long lastSeen;
};

std::vector<CurrentBeacon> currentBeacons;

void BeaconDetected(const std::string &address);
void BeaconLost(const std::string &address);
void SendPayloadToServer(const std::string &payload);

class MyAdvertisedDeviceCallbacks : public BLEAdvertisedDeviceCallbacks
{
  void onResult(BLEAdvertisedDevice advertisedDevice)
  {
    if (advertisedDevice.haveManufacturerData() == true)
    {
      std::string strManufacturerData = advertisedDevice.getManufacturerData();

      // Buffer to store manufacturer data (BLE max is 255 bytes)
      uint8_t cManufacturerData[255];
      size_t dataLength = strManufacturerData.length();

      // Bounds checking to prevent buffer overflow
      if (dataLength <= sizeof(cManufacturerData))
      {
        for (size_t i = 0; i < dataLength; ++i)
        {
          cManufacturerData[i] = static_cast<uint8_t>(strManufacturerData[i]);
        }
        // For iBeacons
        if (dataLength == 25 && cManufacturerData[0] == 0x4C && cManufacturerData[1] == 0x00)
        {

          Serial.println("Found an iBeacon!");
          BLEBeacon oBeacon = BLEBeacon();
          oBeacon.setData(strManufacturerData);

          // Update the last seen time for the beacon
          std::string address = oBeacon.getProximityUUID().toString();
          Serial.print("Beacon UUID: ");
          Serial.println(address.c_str());
          bool found = false;
          for (CurrentBeacon &beacon : currentBeacons)
          {
            if (beacon.address == address)
            {
              beacon.lastSeen = millis();
              found = true;
              break;
            }
          }
          if (!found)
          {
            BeaconDetected(address);
          }
        }

        if (cManufacturerData[0] == 0xE1 || cManufacturerData[0] == 0x10)
        {
          Serial.println("Found a Elliot Beacon!");
          if (advertisedDevice.haveName())
          {
            Serial.print("Device name: ");
            Serial.println(advertisedDevice.getName().c_str());
          }
          Serial.print("Address: ");
          Serial.println(advertisedDevice.getAddress().toString().c_str());
          Serial.println("");

          // Update the last seen time for the beacon
          std::string address = advertisedDevice.getAddress().toString();
          bool found = false;
          for (CurrentBeacon &beacon : currentBeacons)
          {
            if (beacon.address == address)
            {
              beacon.lastSeen = millis();
              found = true;
              break;
            }
          }
          if (!found)
          {
            BeaconDetected(address);
          }
        }
      }
      else
      {
        Serial.printf("Manufacturer data too large (%lu bytes), skipping\n", (unsigned long)dataLength);
      }
    }
  }
};

void initWiFi()
{
  WiFi.mode(WIFI_STA); // Set Wi-Fi Mode as station
  WiFi.begin(ssid, password);

  Serial.println("Connecting to WiFi ..");
  while (WiFi.status() != WL_CONNECTED)
  {
    Serial.print('.');
    delay(1000);
  }

  Serial.println(WiFi.localIP());
  Serial.print("RRSI: ");
  Serial.println(WiFi.RSSI());
}

void connectToServer()
{
  Serial.print("Connecting to ");
  Serial.print(serverIP);
  Serial.print(":");
  Serial.println(serverPort);
  while (!client.connect(serverIP, serverPort))
  {
    Serial.println("Failed to connect to server, retrying in 5 seconds...");
    delay(5000);
  }
}

void BeaconDetected(const std::string &address)
{
  // Check if the beacon is already in the list
  for (const CurrentBeacon &beacon : currentBeacons)
  {
    if (beacon.address == address)
    {
      return; // Beacon already exists, no need to add
    }
  }

  // Add new beacon to the list
  CurrentBeacon newBeacon;
  newBeacon.address = address;
  newBeacon.lastSeen = millis();
  currentBeacons.push_back(newBeacon);

  Serial.print("New beacon detected: ");
  Serial.println(address.c_str());
  SendPayloadToServer("detected/" + address);
}

void BeaconLost(const std::string &address)
{
  Serial.print("Beacon lost: ");
  Serial.println(address.c_str());
  SendPayloadToServer("lost/" + address);
}

void SendPayloadToServer(const std::string &payload)
{
  if (client.connected())
  {
    client.println(payload.c_str());
  }
  else
  {
    connectToServer(); // Attempt to reconnect
    if (client.connected())
    {
      client.println(payload.c_str());
    }
    else
    {
      Serial.println("Failed to reconnect to server, cannot send payload.");
    }
  }
}

void setup()
{
  Serial.begin(115200);
  Serial.println("Scanning...");

  pinMode(BUILTIN_LED, OUTPUT);
  digitalWrite(BUILTIN_LED, LOW); // Turn off the LED initially

  initWiFi();        // Initialize Wi-Fi connection
  connectToServer(); // Connect to the server

  // Initialize CoAP server
  coap.server(callback_light, "light");

  coap.start(); // Start the CoAP server

  xTaskCreatePinnedToCore(
      CoAPTask,    // Task function
      "CoAP Task", // Task name
      4096,        // Stack size
      NULL,        // Parameters
      1,           // Priority
      NULL,        // Task handle
      1            // Core 1
  );

  Serial.println("CoAP server started, listening for light commands on /light");

  BLEDevice::init("");
  pBLEScan = BLEDevice::getScan(); // create new scan
  pBLEScan->setAdvertisedDeviceCallbacks(new MyAdvertisedDeviceCallbacks());
  pBLEScan->setActiveScan(true); // active scan uses more power, but get results faster
  pBLEScan->setInterval(100);
  pBLEScan->setWindow(99); // less or equal setInterval value

  currentBeacons.reserve(100); // Reserve space for 100 beacons to avoid frequent reallocations
}

void loop()
{
  // put your main code here, to run repeatedly:
  BLEScanResults foundDevices = pBLEScan->start(scanTime, false);
  Serial.print("Devices found: ");
  Serial.println(foundDevices.getCount());
  Serial.println("Scan done!");
  pBLEScan->clearResults(); // delete results fromBLEScan buffer to release memory

  // Remove beacons that haven't been seen for more than 10 seconds
  unsigned long currentTime = millis();
  for (std::vector<CurrentBeacon>::iterator it = currentBeacons.begin(); it != currentBeacons.end();)
  {
    if (currentTime - it->lastSeen > 10000) // 10 seconds
    {
      BeaconLost(it->address);
      it = currentBeacons.erase(it); // Remove the beacon from the list
    }
    else
    {
      ++it;
    }
  }

  Serial.print("Currently tracked beacons: ");
  Serial.println(currentBeacons.size());

  delay(2000);
}
