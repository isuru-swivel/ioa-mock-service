import "./globals.css";

export const metadata = {
  title: "Match Mock — AFL feed simulator",
  description: "Fetch a match from SDP and drive its status/periods through the AFL states.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
