/* ==========================================================================
   SOTC Hotels - Shared mock data (static UI only, no APIs)
   Page-specific data lives in each page's own script under assets/js/pages/.
   ========================================================================== */
(function (window) {
  "use strict";

  var SOTC = (window.SOTC = window.SOTC || {});

  SOTC.data = {
    /* City / hotel suggestions for the search widget (Figma 25:1710) */
    cities: [
      { name: "New Delhi", type: "City in India", kind: "city" },
      { name: "Neemrana Fort Palace", type: "Hotel in Neemrana, Rajasthan", kind: "hotel" },
      { name: "Kathmandu", type: "City in Nepal", kind: "city" },
      { name: "Nehru Palace", type: "Area in Delhi", kind: "city" },
      { name: "Shaheed Dweep (Neil Island)", type: "City in Andaman and Nicobar", kind: "city" },
      { name: "New Town", type: "Area in Kolkata", kind: "city" },
      { name: "Mumbai", type: "City in India", kind: "city" },
      { name: "Bangalore", type: "City in India", kind: "city" },
      { name: "Goa", type: "State in India", kind: "city" },
      { name: "Jaipur", type: "City in Rajasthan", kind: "city" },
      { name: "Dubai", type: "City in UAE", kind: "city" },
      { name: "DoubleTree by Hilton Dubai M Square Hotel and Residences", type: "Hotel in Dubai, UAE", kind: "hotel" }
    ],

    /* Demo "today": the Figma calendar (25:1812) shows May 2024 with 1-16 May in the past */
    demoToday: "2024-05-17",

    /* Default search used by every page (matches the Figma screens) */
    defaultSearch: {
      city: "New Delhi",
      cityLabel: "New Delhi, IN",
      checkIn: "2024-05-17",
      checkOut: "2024-05-21",
      rooms: [{ adults: 2, children: 0 }]
    },

    /* The booking carried from PDP through checkout (TDP / Payment / Success / Failed) */
    booking: {
      hotelName: "DoubleTree by Hilton Dubai M Square Hotel and Residences",
      roomName: "Deluxe Room, 1 Queen Bed with Breakfast",
      nights: 2,
      travellers: "2 Adults, 1 Child",
      checkInTime: "12:00 PM",
      checkOutTime: "10:30 AM",
      checkInDate: "17 May, 2026",
      checkOutDate: "19 May, 2026",
      fare: {
        base: 14200,
        baseNote: "(1 room x 1 night)",
        feesTaxes: 850,
        promoDiscount: 600,
        edgePoints: 300,
        convenienceFee: 50,
        gst: 2652,
        due: 12380
      },
      paymentMode: "Pay At Hotel",
      contact: { email: "al***@gmail.com", phone: "+91 ******5544" },
      refSuccess: "HO00158913",
      refFailed: "HP00019087"
    },

    /* Rotating tips on the SRP loading interstitial (Figma 41:620) */
    loaderTips: [
      "SOTC Offers More than Thousand International Holiday Packages.",
      "Book with Zero Payment and pay closer to your stay.",
      "Edge Points can be redeemed for additional savings on hotels.",
      "Free cancellation is available on thousands of properties."
    ]
  };
})(window);
