/** @type {import('next').NextConfig} */
const nextConfig = {
  // สลิปที่ส่งเป็น base64 ผ่าน API route อาจใหญ่กว่าค่า default (1mb)
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
