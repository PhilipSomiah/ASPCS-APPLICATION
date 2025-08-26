import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
// Removed ChartBar import as it's being replaced by an image
import { useState, useRef, useEffect } from "react";

// Helper to get initials from username
function getInitials(name: string) {
  if (!name) return "U"; // Default to 'U' if no name
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0][0].toUpperCase();
  // Get first letter of first name and first letter of last name
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const Navbar = () => {
  const navigate = useNavigate();
  // We no longer need dropdownOpen state as the initials button will directly trigger logout
  // const [dropdownOpen, setDropdownOpen] = useState(false);
  // const dropdownRef = useRef<HTMLDivElement>(null); // No longer needed for dropdown

  // Get user's first name from localStorage, set a default if not found
  const userFirstName = localStorage.getItem("userFirstName") || "User";

  // The logout function
  const handleLogout = () => {
    localStorage.removeItem("token"); // Clear the authentication token
    localStorage.removeItem("userFirstName"); // Clear the stored user's first name
    navigate("/auth"); // Redirect to the login page
  };

  return (
    <header className="border-b shadow-sm bg-black">
      <div className="container flex items-center justify-between h-16 px-4">
        <div className="flex items-center space-x-2">
          <img
            src="/Images/aspcs.logo.png" // Public path to your logo image
            alt="ASPCS Logo"
            className="h-12 w-auto" // Increased height to h-10
            draggable={false}
          />
          <Link to="/" className="font-semibold text-lg text-white">
            ASPCS
          </Link>
        </div>
        <nav className="flex items-center">
          <ul className="flex space-x-4 overflow-x-auto">
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/startup-prompt">Home</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/data-input">Data Input</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/chart-selection">Chart Selection</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/chart-visualization">View Charts</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/trend-analysis">Trend Analysis</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/view-data">View Data</Link>
              </Button>
            </li>
            <li>
              <Button variant="ghost" asChild className="text-white">
                <Link to="/settings">Settings</Link>
              </Button>
            </li>
          </ul>
          {/* Logout Button with Initials and Hover Effect */}
          <div className="relative ml-6">
            <Button
              onClick={handleLogout} // Directly call logout on click
              className="rounded-full bg-white w-10 h-10 flex items-center justify-center text-black font-bold text-lg border-2 border-white shadow transition-colors
                         hover:bg-black hover:text-white" // Apply hover styles here
              title={`Logout (${userFirstName})`} // Add tooltip for full name
              style={{ minWidth: 40, minHeight: 40 }} // Ensure consistent size
            >
              {getInitials(userFirstName)} {/* Display user initials */}
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
