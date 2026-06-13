import { Toaster } from "react-hot-toast";

export default function PublicLayout({ children }) {
  return (
    <div className="page-container">
      {children}
      <Toaster position="top-center" />
    </div>
  );
}