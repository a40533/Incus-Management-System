import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { ProfileContext } from "../../plugin/Context";
import UserData from "../../plugin/UserData";

function Header() {
  const [profile, setProfile] = useContext(ProfileContext);
  const userData = UserData();

  // Use profile context if available, otherwise fall back to user data from JWT
  const displayName = profile?.full_name || userData?.full_name || userData?.username || 'User';
  const displayAbout = profile?.about || userData?.about || 'Incus Instance Management';
  const displayImage = profile?.image || userData?.profile_image || '/default-avatar.png';

  return (
    <div className="row align-items-center">
      <div className="col-xl-12 col-lg-12 col-md-12 col-12">
        <div className="card px-4 pt-2 pb-4 shadow-sm rounded-3">
          <div className="d-flex align-items-end justify-content-between">
            <div className="d-flex align-items-center">
              <div className="me-2 position-relative d-flex justify-content-end align-items-end mt-n5">
                <img
                  src={displayImage}
                  className="avatar-xl rounded-circle border border-4 border-white"
                  alt="avatar"
                  style={{
                    width: "70px",
                    height: "70px",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                  onError={(e) => {
                    e.target.src = "/default-avatar.png";
                  }}
                />
              </div>
              <div className="lh-1">
                <h2 className="mb-0">{displayName}</h2>
                <p className="mb-0 d-block">{displayAbout}</p>
                <small className="text-muted">
                  <i className="fas fa-server me-1"></i>
                  Incus Management System
                </small>
              </div>
            </div>
            <div>
              <Link
                to="/profile"
                className="btn btn-primary btn-sm d-none d-md-block"
              >
                Account Settings <i className="fas fa-gear"></i>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Header;
