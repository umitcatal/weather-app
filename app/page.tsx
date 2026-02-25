"use client";

import { FormEvent, KeyboardEvent, useCallback, useEffect, useState } from "react";

type WeatherData = {
  city: string;
  country: string;
  time: string;
  timezone: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  minTemp: number;
  maxTemp: number;
};

type GeoLocation = {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
};

function getWeatherText(code: number) {
  if (code === 0) return "Açık";
  if ([1, 2, 3].includes(code)) return "Parçalı bulutlu";
  if ([45, 48].includes(code)) return "Sisli";
  if ([51, 53, 55, 56, 57].includes(code)) return "Çiseli";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Yağmurlu";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Karlı";
  if ([95, 96, 99].includes(code)) return "Fırtınalı";
  return "Bilinmiyor";
}

function getWeatherThemeClass(code: number) {
  if (code === 0) return "weather-theme-sunny";
  if ([1, 2, 3, 45, 48].includes(code)) return "weather-theme-cloudy";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return "weather-theme-rainy";
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "weather-theme-snowy";
  if ([95, 96, 99].includes(code)) return "weather-theme-storm";
  return "weather-theme-default";
}

export default function Home() {
  const [query, setQuery] = useState("Istanbul");
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState("");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [suggestions, setSuggestions] = useState<GeoLocation[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  const fetchWeatherFromLocation = useCallback(async (location: GeoLocation) => {
    const forecastResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`,
    );
    const forecastData = await forecastResponse.json();

    setWeather({
      city: location.name,
      country: location.country,
      time: forecastData.current.time,
      timezone: forecastData.timezone,
      temperature: forecastData.current.temperature_2m,
      apparentTemperature: forecastData.current.apparent_temperature,
      humidity: forecastData.current.relative_humidity_2m,
      windSpeed: forecastData.current.wind_speed_10m,
      weatherCode: forecastData.current.weather_code,
      minTemp: forecastData.daily.temperature_2m_min[0],
      maxTemp: forecastData.daily.temperature_2m_max[0],
    });
  }, []);

  const fetchWeather = useCallback(async (city: string) => {
    try {
      setLoading(true);
      setError("");

      const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr&format=json`,
      );
      const geoData = await geoResponse.json();

      if (!geoData?.results?.length) {
        throw new Error("Şehir bulunamadı");
      }

      const location = geoData.results[0];
      await fetchWeatherFromLocation(location);
    } catch {
      setWeather(null);
      setError("Veri alınamadı. Şehir adını kontrol edip tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  }, [fetchWeatherFromLocation]);

  useEffect(() => {
    fetchWeather("Istanbul");
  }, [fetchWeather]);

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      setSuggestions([]);
      setActiveSuggestionIndex(-1);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        setSearchLoading(true);
        const response = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(value)}&count=5&language=tr&format=json`,
        );
        const data = await response.json();
        setSuggestions(data?.results ?? []);
        setActiveSuggestionIndex(-1);
      } catch {
        setSuggestions([]);
        setActiveSuggestionIndex(-1);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [query]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
    fetchWeather(query.trim());
  };

  const handleSelectSuggestion = async (location: GeoLocation) => {
    try {
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
      setQuery(location.name);
      setLoading(true);
      setError("");
      await fetchWeatherFromLocation(location);
    } catch {
      setWeather(null);
      setError("Veri alınamadı. Şehir adını kontrol edip tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev >= suggestions.length - 1 ? 0 : prev + 1,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1,
      );
      return;
    }

    if (event.key === "Enter" && activeSuggestionIndex >= 0) {
      event.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestionIndex]);
      return;
    }

    if (event.key === "Escape") {
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    }
  };

  useEffect(() => {
    const body = document.body;
    const themeClasses = [
      "weather-theme-default",
      "weather-theme-sunny",
      "weather-theme-cloudy",
      "weather-theme-rainy",
      "weather-theme-snowy",
      "weather-theme-storm",
    ];

    body.classList.remove(...themeClasses);

    if (weather) {
      body.classList.add(getWeatherThemeClass(weather.weatherCode));
    } else {
      body.classList.add("weather-theme-default");
    }

    return () => {
      body.classList.remove(...themeClasses);
      body.classList.add("weather-theme-default");
    };
  }, [weather]);

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 md:p-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-xl backdrop-blur md:p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Hava Durumu
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="mb-6 flex gap-3">
            <div className="relative w-full">
              <input
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={handleInputKeyDown}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setShowSuggestions(true);
                  setActiveSuggestionIndex(-1);
                }}
                placeholder="Şehir adı girin (örn: Ankara)"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none ring-sky-300 focus:ring"
              />

              {showSuggestions && query.trim().length >= 2 && (
                <div className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {searchLoading && (
                    <p className="px-3 py-2 text-sm text-slate-500">Öneriler yükleniyor...</p>
                  )}

                  {!searchLoading && suggestions.length === 0 && (
                    <p className="px-3 py-2 text-sm text-slate-500">Sonuç bulunamadı.</p>
                  )}

                  {!searchLoading &&
                    suggestions.map((location, index) => (
                      <button
                        key={location.id}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveSuggestionIndex(index)}
                        onClick={() => handleSelectSuggestion(location)}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100 ${
                          activeSuggestionIndex === index ? "bg-slate-100" : ""
                        }`}
                      >
                        {location.name}
                        {location.admin1 ? `, ${location.admin1}` : ""} - {location.country}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-5 py-3 font-medium text-white transition hover:bg-sky-700"
            >
              Ara
            </button>
          </form>

          {loading && <p className="text-slate-600">Yükleniyor...</p>}
          {error && <p className="text-red-600">{error}</p>}

          {weather && !loading && (
            <div className="space-y-5">
              <div>
                <h2 className="text-3xl font-bold md:text-4xl">{weather.city}</h2>
                <p className="text-slate-600">{weather.country}</p>
              </div>

              <div className="flex items-end gap-3">
                <p className="text-6xl font-bold leading-none">
                  {Math.round(weather.temperature)}°
                </p>
                <p className="pb-2 text-lg text-slate-700">
                  {getWeatherText(weather.weatherCode)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <InfoCard label="Hissedilen" value={`${Math.round(weather.apparentTemperature)}°`} />
                <InfoCard label="Nem" value={`${weather.humidity}%`} />
                <InfoCard label="Rüzgar" value={`${Math.round(weather.windSpeed)} km/sa`} />
                <InfoCard
                  label="Günlük"
                  value={`${Math.round(weather.minTemp)}° / ${Math.round(weather.maxTemp)}°`}
                />
              </div>

              <p className="text-xs text-slate-500">
                Zaman: {weather.time.replace("T", " ")} ({weather.timezone})
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}
