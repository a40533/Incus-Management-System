import axios from "axios";
import { getRefreshedToken, isAccessTokenExpired, setAuthUser } from "./auth";
import { API_BASE_URL } from "./constants";
import Cookies from "js-cookie";

const useAxios = () => {
  const accessToken = Cookies.get("access_token");
  const refreshToken = Cookies.get("refresh_token");

  const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  axiosInstance.interceptors.request.use(async (req) => {
    // Check if current token is expired
    if (accessToken && !isAccessTokenExpired(accessToken)) {
      req.headers.Authorization = `Bearer ${accessToken}`;
      return req;
    }

    // Token is expired or doesn't exist, try to refresh
    if (refreshToken) {
      try {
        const response = await getRefreshedToken();
        if (response.access) {
          setAuthUser(response.access, response.refresh);
          req.headers.Authorization = `Bearer ${response.access}`;
        }
      } catch (error) {
        console.error("Token refresh failed:", error);
        // Could redirect to login here if needed
      }
    }

    return req;
  });

  // Add response interceptor to handle 401 errors
  axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401 && refreshToken) {
        try {
          const response = await getRefreshedToken();
          if (response.access) {
            setAuthUser(response.access, response.refresh);
            // Retry the original request with new token
            error.config.headers.Authorization = `Bearer ${response.access}`;
            return axiosInstance.request(error.config);
          }
        } catch (refreshError) {
          console.error("Token refresh failed:", refreshError);
        }
      }
      return Promise.reject(error);
    }
  );

  return axiosInstance;
};

export default useAxios;
