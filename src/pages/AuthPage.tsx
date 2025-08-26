import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useNavigate } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { toast } from "@/components/ui/use-toast"; // Ensure this import is present

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState(""); // used only during signup
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleToggle = () => {
    setIsLogin(!isLogin);
    // Clear fields when toggling mode
    setEmail("");
    setPassword("");
    setName("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Use state values directly instead of re-getting from DOM
    const payload = isLogin
      ? { email, password }
      : { name, email, password };

    try {
      const res = await fetch(`http://localhost:5000/api/auth/${isLogin ? "login" : "signup"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        toast({
          variant: "destructive",
          title: "Authentication Failed",
          description: data.message || "Invalid credentials. Please try again.",
        });
      } else {
        if (data.token) {
          localStorage.setItem("token", data.token);
        }

        // Handle personalized success message for login
        if (isLogin) {
          const userName = data.name || email.split('@')[0]; // Use name from backend, or derive from email
          const firstName = userName.split(' ')[0]; // Get the first word as first name
          localStorage.setItem("userFirstName", firstName); // Store first name
          toast({
            title: `${firstName}, you have successfully logged in!`,
            description: "Redirecting to Startup Prompt...",
          });
        } else {
          toast({
            title: "Sign Up Successful",
            description: "Account created! Please login now.",
          });
          setIsLogin(true); // Switch to login mode after successful signup
        }

        // Navigate after a short delay to allow toast to be seen
        setTimeout(() => {
          navigate("/startup-prompt");
        }, 1500); // Adjust delay as needed
      }
    } catch (error) {
      console.error("Authentication error:", error);
      toast({
        variant: "destructive",
        title: "Network Error",
        description: "Could not connect to the authentication server. Please check your connection.",
      });
    }
  };

  return (
    <div className="fixed inset-0 flex w-screen h-screen overflow-hidden">
      <div className="w-1/2 hidden md:block">
        <img
          src="/Images/Authbanner.jpg"
          alt="Auth Banner"
          className="w-full h-full object-cover"
          draggable={false}
        />
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center bg-blue-300 min-h-screen h-screen">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-lg">
          <h1 className="text-3xl font-bold text-center mb-6">
            Automated Statistical Process Control System
          </h1>
          <p className="text-center mb-4">
            {isLogin ? "Login to your account" : "Create a new account"}
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="relative">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pr-10"
              />
              <span
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-9 cursor-pointer text-gray-500"
                style={{ top: "38px" }}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </span>
            </div>
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              {isLogin ? "Login" : "Sign Up"}
            </Button>
          </form>
          <p className="text-center text-sm text-gray-700 mt-4">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button
              type="button"
              onClick={handleToggle}
              className="text-blue-600 hover:underline ml-1 font-medium"
            >
              {isLogin ? "Sign Up" : "Login"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
