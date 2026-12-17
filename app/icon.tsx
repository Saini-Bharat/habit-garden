import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fbf6ec",
        }}
      >
        <svg width="320" height="320" viewBox="0 0 24 24" fill="none">
          <path d="M12 21v-9" stroke="#4f6e39" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" fill="#9bb87d" stroke="#4f6e39" strokeWidth="1.2" />
          <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" fill="#9bb87d" stroke="#4f6e39" strokeWidth="1.2" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
