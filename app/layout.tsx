import "./styles.css";
export const metadata = { title: "Work2Hire · Business Command Centre" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
