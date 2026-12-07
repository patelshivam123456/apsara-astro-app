import Svg, { Circle, Path, Rect, Text } from "react-native-svg";

export type HomeToolIconName = "kundali" | "numerology" | "horoscope" | "compatibility" | "pooja";

const sunRays = "M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2M10.5 3.5l1.1 2.7m8.8 19.6 1.1 2.7M3.5 10.5l2.7 1.1m19.6 8.8 2.7 1.1M3.5 21.5l2.7-1.1m19.6-8.8 2.7-1.1m-18 18 1.1-2.7m8.8-19.6 1.1-2.7";

export function HomeToolIcon({ name }: { name: HomeToolIconName }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 32 32" fill="none" stroke="#FFFFFF" strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round">
      {name === "kundali" ? (
        <>
          <Rect x={4} y={4} width={24} height={24} rx={1} />
          <Path d="M4 4l24 24M28 4 4 28M16 4l12 12-12 12L4 16Z" />
          <Path d="M9 6.5h2m10 0h2M6 12v2m20-2v2M6 18v2m20-2v2M9 25.5h2m10 0h2" strokeWidth={0.8} />
        </>
      ) : null}
      {name === "numerology" ? (
        <>
          <Rect x={5} y={4} width={22} height={24} rx={3} />
          <Path d="M12.33 4v24M19.67 4v24M5 12h22M5 20h22" strokeWidth={0.75} />
          {["4", "9", "2", "3", "5", "7", "8", "1", "6"].map((number, index) => (
            <Text key={number} x={8.67 + (index % 3) * 7.33} y={10.6 + Math.floor(index / 3) * 8} textAnchor="middle" fill="#FFFFFF" stroke="none" fontSize={6.4} fontWeight="700">
              {number}
            </Text>
          ))}
        </>
      ) : null}
      {name === "horoscope" ? (
        <>
          <Circle cx={16} cy={16} r={8.5} />
          <Circle cx={16} cy={16} r={6} />
          <Path d={sunRays} />
          <Path d="M13 14.5h.5m5 0h.5m-3.4 0-.5 2h1.3m-2.8 2c1.6 1.2 3.2 1.2 4.8 0" strokeWidth={0.85} />
        </>
      ) : null}
      {name === "compatibility" ? (
        <>
          <Path d="M14.1 24.4C11.1 22.3 2.7 16.9 2.7 10.7a5.8 5.8 0 0 1 11.4-1.5 5.8 5.8 0 0 1 11.3 1.5c0 2.3-1.2 4.5-3 6.4" />
          <Path d="M21.7 28.7c-1.8-1.3-8-5.3-8-9.4a4.1 4.1 0 0 1 8-1.1 4.1 4.1 0 0 1 8 1.1c0 4.1-6.2 8.1-8 9.4Z" />
        </>
      ) : null}
      {name === "pooja" ? (
        <>
          <Path d="M6 29h20v-3H6zm2-3V14l8-5 8 5v12M6 14h20M9 18h14M11 26v-5h10v5M9 11h14M12 8h8m-4 1V3l6 2-6 2M15 26v-4h2v4" />
        </>
      ) : null}
    </Svg>
  );
}
