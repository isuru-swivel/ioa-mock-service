import "./globals.css";

export const metadata = {
  title: "AFL Match Day Toolkit",
  description: "Simulate AFL match feeds, test interchange transactions, and edit squad JSON.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
