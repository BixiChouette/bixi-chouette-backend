
import os
import urllib.request
import urllib.error

url = os.getenv("BIXI_CSV_URL")

try:
    response = urllib.request.urlopen(url, timeout=30)
    print("SUCCESS:", response.status)
    print("Content-Type:", response.headers.get("Content-Type"))
    print("First bytes:", response.read(100))

except urllib.error.HTTPError as e:
    print("HTTP STATUS:", e.code)
    print("AZURE ERROR CODE:", e.headers.get("x-ms-error-code"))
    print("AZURE MESSAGE:", e.read().decode("utf-8", errors="replace"))
