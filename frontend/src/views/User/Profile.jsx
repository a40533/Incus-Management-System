import React, { useState, useEffect } from "react";
import BaseHeader from "../partials/BaseHeader";
import BaseFooter from "../partials/BaseFooter";
import UserData from "../plugin/UserData";
import Toast from "../plugin/Toast";
import { useTheme } from "../../contexts/ThemeContext";
import ThemeToggle from "../../components/ThemeToggle";
import { updateUserProfile } from "../../utils/axios";

function Profile() {
  const [profileData, setProfileData] = useState({
    username: "",
    full_name: "",
    email: "",
  });
  const [loading, setLoading] = useState(false);
  const { isDarkMode, theme } = useTheme();

  // Get user data from JWT token
  const userData = UserData();

  useEffect(() => {
    if (userData) {
      setProfileData({
        username: userData.username || "",
        full_name: userData.full_name || userData.username || "",
        email: userData.email || "",
      });
    }
  }, [userData]);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileData({
      ...profileData,
      [name]: value,
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    
    if (!profileData.full_name.trim()) {
      Toast().fire({
        icon: "error",
        title: "Full name is required",
      });
      return;
    }

    if (!profileData.username.trim()) {
      Toast().fire({
        icon: "error",
        title: "Username is required",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await updateUserProfile({
        username: profileData.username.trim(),
        full_name: profileData.full_name.trim()
      });
      
      Toast().fire({
        icon: "success",
        title: response.data.message || "Profile updated successfully!",
      });
      
    } catch (error) {
      console.error("Error updating profile:", error);
      const errorMessage = error.response?.data?.message || "Failed to update profile. Please try again.";
      Toast().fire({
        icon: "error",
        title: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  if (!userData) {
    return (
      <>
        <BaseHeader />
        <section className="pt-5 pb-5">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-8 col-md-10 col-12">
                <div className="alert alert-warning" role="alert">
                  <h4 className="alert-heading">Authentication Required</h4>
                  <p>Please log in to view your profile.</p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <BaseFooter />
      </>
    );
  }

  return (
    <>
      <BaseHeader />
      <section className="pt-5 pb-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8 col-md-10 col-12">
              {/* User Header */}
              <div className="card mb-4">
                <div className="card-body text-center">
                  <img
                    src="/default-avatar.png"
                    className="avatar-xl rounded-circle mb-3"
                    alt="avatar"
                    style={{
                      width: "80px",
                      height: "80px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                  <h3 className="mb-1">{profileData.full_name || 'User'}</h3>
                  <p className="text-muted">Incus Management System</p>
                </div>
              </div>

              {/* Profile Form */}
              <div className="card">
                <div className="card-header">
                  <h4 className="mb-0">Profile Details</h4>
                  <p className="mb-0 text-muted">
                    Manage your account information.
                  </p>
                </div>
                <form className="card-body" onSubmit={handleFormSubmit}>
                  <div className="row">
                    <div className="col-12 mb-3">
                      <label className="form-label" htmlFor="username">
                        Username *
                      </label>
                      <input
                        type="text"
                        id="username"
                        className="form-control"
                        placeholder="Enter your username"
                        required
                        value={profileData.username}
                        onChange={handleProfileChange}
                        name="username"
                      />
                    </div>

                    <div className="col-12 mb-3">
                      <label className="form-label" htmlFor="full_name">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        id="full_name"
                        className="form-control"
                        placeholder="Enter your full name"
                        required
                        value={profileData.full_name}
                        onChange={handleProfileChange}
                        name="full_name"
                      />
                    </div>
                    
                    <div className="col-12 mb-3">
                      <label className="form-label" htmlFor="email">
                        Email Address
                      </label>
                      <input
                        type="email"
                        id="email"
                        className="form-control"
                        placeholder="Email address"
                        value={profileData.email}
                        readOnly
                        disabled
                      />
                      <small className="text-muted">Email cannot be changed</small>
                    </div>
                    
                    <div className="col-12">
                      <button 
                        className="btn btn-primary" 
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            Updating...
                          </>
                        ) : (
                          <>
                            Update Profile
                          </>
                        )}
                      </button>
                      <a href="/incus" className="btn btn-outline-secondary ms-2">
                        Back to Incus Management
                      </a>
                    </div>
                  </div>
                </form>
              </div>

              {/* Theme Settings */}
              <div className="card mt-4">
                <div className="card-header">
                  <h4 className="mb-0">Appearance Settings</h4>
                  <p className="mb-0 text-muted">
                    Customize your theme preferences.
                  </p>
                </div>
                <div className="card-body">
                  <div className="row align-items-center">
                    <div className="col-md-8">
                      <h6 className="mb-1">Theme Mode</h6>
                      <p className="text-muted mb-0">
                        Choose between light and dark theme. Currently using <strong>{theme}</strong> mode.
                      </p>
                    </div>
                    <div className="col-md-4 text-md-end">
                      <ThemeToggle />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <BaseFooter />
    </>
  );
}

export default Profile;
