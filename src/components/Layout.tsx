import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

const Layout = () => {
  const location = useLocation();
  // Hide Navbar and Footer on AuthPage ("/" and "/AuthPage")
  const hideNavAndFooter =
    location.pathname === "/" || location.pathname.toLowerCase() === "/authpage";

  return (
    <div className="flex flex-col min-h-screen bg-blue-50">
      {!hideNavAndFooter && <Navbar />}
      <main className="flex-grow container py-8 px-4 animate-fade-in">
        <Outlet />
      </main>
      {!hideNavAndFooter && <Footer />}
    </div>
  );
};

export default Layout;
