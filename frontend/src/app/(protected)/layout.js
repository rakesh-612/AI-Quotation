

export default function ProtectedLayout({ children }) {
  return (
    <div>
      {/* <Sidebar /> */}
      <main>{children}</main>
    </div>
  );
}