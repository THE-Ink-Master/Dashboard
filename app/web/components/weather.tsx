import { Suspense } from "react";
import { fetchWeatherApi } from "openmeteo";
import { Canvas } from "skia-canvas";
import { Chart } from "chart.js/auto";

// https://open-meteo.com/en/docs?timezone=auto&hourly=temperature_2m,rain&current=temperature_2m,rain,showers,snowfall

async function weatherData(config: configType) {
  try {
    const TZ = process.env.TZ;
    if (!TZ) {
      let error;
      if (process.platform === "win32") {
        throw new Error(`Timezone not found
Windows detected, please set TZ in a .env file`);
      } else {
        throw new Error("Timezone not found");
      }
    }
    if (!config.latitude || !config.longitude) {
      throw new Error("Longitude or Latitude not found");
    }
    const time = encodeURIComponent(TZ);
    const long = config.longitude;
    const lat = config.latitude;

    const params = {
      latitude: lat,
      longitude: long,
      hourly: ["temperature_2m", "rain"],
      timezone: TZ,
      forecast_days: 1,
      timeformat: "unixtime",
    };

    const url = "https://api.open-meteo.com/v1/forecast";
    const responses = await fetchWeatherApi(url, params);

    const response = responses[0];
    const utcOffsetSeconds = response.utcOffsetSeconds();

    const hourly = response.hourly()!;

    const weatherData = {
      hourly: {
        time: Array.from(
          {
            length:
              (Number(hourly.timeEnd()) - Number(hourly.time())) /
              hourly.interval(),
          },
          (_, i) =>
            new Date(
              (Number(hourly.time()) +
                i * hourly.interval() +
                utcOffsetSeconds) *
                1000,
            ),
        ),
        temperature_2m: hourly.variables(0)!.valuesArray(),
        rain: hourly.variables(1)!.valuesArray(),
      },
    };

    if (
      !weatherData.hourly.temperature_2m ||
      weatherData.hourly.temperature_2m.length < 24
    ) {
      throw new Error("Could not get weather data");
    }

    const averageTemp = [];
    let current = 0;
    const currentArray = [];
    for (let i = 0; i < weatherData.hourly.temperature_2m.length; i++) {
      const currentTemp = weatherData.hourly.temperature_2m[i];
      if (current === 3) {
        averageTemp.push(
          (currentArray[0] + currentArray[1] + currentArray[2]) / 3,
        );
        currentArray.length = 0;
        current = 0;
        currentArray.push(currentTemp);
        current++;
      } else {
        currentArray.push(currentTemp);
        current++;
      }
    }

    // This is all I have for weather data, no idea how to add a chart showing the data, skia-canvas and chart.js are packages in this project,

    const dataOut = (
      <div className="dashboardDataWeatherContent">
        <p className="dashboardDataWeather"></p>
      </div>
    );
    return dataOut;
  } catch (err) {
    return (
      <div className="dashboardDataWeatherContent">
        <p className="dashboardDataWeather">{"" + err}</p>
      </div>
    );
  }
}

export async function weatherApi(config: configType, key: number) {
  console.log("Sending api request to Weather");
  try {
    if (!config || !key) {
      console.log("invalid input data");
      const missingInput: string[] = [];
      if (!config.config) {
        missingInput.push("No config");
      }
      if (key === undefined || key === null) {
        missingInput.push("Error 500: No key value");
      }
      console.log(missingInput);
      throw new Error(`Missing Input: ${missingInput}`);
    }
    return (
      <a key={key}>
        <div className="dashboardBoxWeather">
          <div className="dashboardBoxWeatherInfo">
            <div className="dashboardBoxWeatherName">
              <p>Weather</p>
            </div>
          </div>
          <Suspense fallback={<p className="loadingText">Loading...</p>}>
            {weatherData(config)}
          </Suspense>
        </div>
      </a>
    );
  } catch (err) {
    console.error(err);
    return (
      <div key={key} className="dashboardBoxWeather">
        <div className="dashboardBoxWeatherInfo">
          <p>Weather - Error!</p>
        </div>
        <div className="dashboardDataWeatherContent">
          <p className="dashboardDataWeather">{"" + err}</p>
        </div>
      </div>
    );
  }
}
