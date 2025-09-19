import React, { useState, useContext } from "react";

import BaseHeader from "../partials/BaseHeader";
import BaseFooter from "../partials/BaseFooter";
import Sidebar from "./Partials/Sidebar";
import Header from "./Partials/Header";

import useAxios from "../../utils/useAxios";
import UserData from "../plugin/UserData";
import Toast from "../plugin/Toast";

function ChangePassword() {
  const [password, setPassword] = useState({
    old_password: "",
    new_password: "",
    confirm_new_password: "",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPassword({
      ...password,
      [name]: value,
    });
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors({
        ...errors,
        [name]: "",
      });
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!password.old_password.trim()) {
      newErrors.old_password = "Old password is required";
    }
    
    if (!password.new_password.trim()) {
      newErrors.new_password = "New password is required";
    } else if (password.new_password.length < 8) {
      newErrors.new_password = "Password must be at least 8 characters long";
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password.new_password)) {
      newErrors.new_password = "Password must contain at least one uppercase letter, one lowercase letter, and one number";
    }
    
    if (!password.confirm_new_password.trim()) {
      newErrors.confirm_new_password = "Please confirm your new password";
    } else if (password.new_password !== password.confirm_new_password) {
      newErrors.confirm_new_password = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const changePasswordSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      const formdata = new FormData();
      formdata.append("user_id", UserData()?.user_id);
      formdata.append("old_password", password.old_password);
      formdata.append("new_password", password.new_password);

      const res = await useAxios().post(`user/change-password/`, formdata);
      
      Toast().fire({
        icon: res.data.icon || "success",
        title: res.data.message || "Password changed successfully!",
      });

      // Reset form on success
      setPassword({
        old_password: "",
        new_password: "",
        confirm_new_password: "",
      });
      setErrors({});
    } catch (error) {
      console.error("Error changing password:", error);
      Toast().fire({
        icon: "error",
        title: error.response?.data?.message || "Failed to change password. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <BaseHeader />

      <section className="pt-5 pb-5">
        <div className="container">
          <Header />
          <div className="row mt-0 mt-md-4">
            <Sidebar />
            <div className="col-lg-9 col-md-8 col-12">
              <div className="card">
                <div className="card-header">
                  <h3 className="mb-0">Change Password</h3>
                  <p className="mb-0 text-muted">
                    Update your password to keep your account secure.
                  </p>
                </div>
                <div className="card-body">
                  <form
                    className="row gx-3 needs-validation"
                    noValidate
                    onSubmit={changePasswordSubmit}
                  >
                    <div className="mb-3 col-12 col-md-12">
                      <label className="form-label" htmlFor="old_password">
                        Current Password *
                      </label>
                      <input
                        type="password"
                        id="old_password"
                        className={`form-control ${errors.old_password ? 'is-invalid' : ''}`}
                        placeholder="Enter your current password"
                        required
                        name="old_password"
                        value={password.old_password}
                        onChange={handlePasswordChange}
                      />
                      {errors.old_password && (
                        <div className="invalid-feedback">
                          {errors.old_password}
                        </div>
                      )}
                    </div>

                    <div className="mb-3 col-12 col-md-12">
                      <label className="form-label" htmlFor="new_password">
                        New Password *
                      </label>
                      <input
                        type="password"
                        id="new_password"
                        className={`form-control ${errors.new_password ? 'is-invalid' : ''}`}
                        placeholder="Enter your new password"
                        required
                        name="new_password"
                        value={password.new_password}
                        onChange={handlePasswordChange}
                      />
                      {errors.new_password && (
                        <div className="invalid-feedback">
                          {errors.new_password}
                        </div>
                      )}
                      <div className="form-text">
                        Password must be at least 8 characters long and contain uppercase, lowercase, and numeric characters.
                      </div>
                    </div>

                    <div className="mb-3 col-12 col-md-12">
                      <label className="form-label" htmlFor="confirm_new_password">
                        Confirm New Password *
                      </label>
                      <input
                        type="password"
                        id="confirm_new_password"
                        className={`form-control ${errors.confirm_new_password ? 'is-invalid' : ''}`}
                        placeholder="Confirm your new password"
                        required
                        name="confirm_new_password"
                        value={password.confirm_new_password}
                        onChange={handlePasswordChange}
                      />
                      {errors.confirm_new_password && (
                        <div className="invalid-feedback">
                          {errors.confirm_new_password}
                        </div>
                      )}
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
                            Changing Password...
                          </>
                        ) : (
                          <>
                            Save New Password <i className="fas fa-check-circle"></i>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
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

export default ChangePassword;
