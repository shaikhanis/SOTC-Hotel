var windowWidth = $(window).width();
var searchBarExist = $(".searchbar_wrapper").length;
var searchBarWrapper;

$(window).on("scroll", function () {
    var y = $(this).scrollTop();

    toggleSticky(".SOTC_Homepage", y);
    toggleSticky(".holiday_srp_page", y);

    if (typeof searchBarExist !== "undefined" && searchBarExist > 0) {
        sticky_relocate_pdp();
    }
});

function toggleSticky(scope, y) {
    const header = $(scope + " .page_header");
    const searchbar = $(scope + " .input-container");
    const mobileWrapper = searchbar.closest(".mobile-search-wrapper");
    const chatBoat = $(".chatBoatNewUI");

    if (y > 100) {
        header.addClass("sticky_header");
        chatBoat.addClass("show-sticky");
        searchbar.addClass("sticky_searchbar");
        mobileWrapper.addClass("active-parent");
        $('.destinations').first().addClass('sticky-gap');
    } else {
        header.removeClass("sticky_header");
        searchbar.removeClass("sticky_searchbar");
        mobileWrapper.removeClass("active-parent");
        chatBoat.removeClass("show-sticky");
        $('.destinations').first().removeClass('sticky-gap');

    }
}

function sticky_relocate_pdp() {
    var window_top = $(window).scrollTop();
    if (window_top >= searchBarWrapper) {
        $(".searchbar_wrapper").addClass("fixed_searchbar");
    } else {
        $(".searchbar_wrapper").removeClass("fixed_searchbar");
    }
}

$(document).ready(function () {
    // ✅ Auto-highlight active menu item based on URL
    var currentURL = window.location.href.toLowerCase();
    var matched = false;

    if (currentURL.includes("holiday")) {
        $(".nav_link.holidays").addClass("active");
        matched = true;
    } else if (currentURL.includes("flight")) {
        $(".nav_link.flight").addClass("active");
        matched = true;
    } else if (currentURL.includes("hotel")) {
        $(".nav_link.hotel").addClass("active");
        matched = true;
    } else if (currentURL.includes("cruise")) {
        $(".nav_link.cruise").addClass("active");
        matched = true;
    } else if (currentURL.includes("reward")) {
        $(".nav_link.reward").addClass("active");
        matched = true;
    } else if (currentURL.includes("offers")) {
        $(".nav_link.offers").addClass("active");
        matched = true;
    }

    if (!matched) {
        $(".nav_link.holidays").addClass("active");
    }

    // ✅ Searchbar position
    if (typeof searchBarExist !== "undefined" && searchBarExist > 0) {
        searchBarWrapper = $(".searchbar_wrapper").offset().top - 50;
    }

    // ✅ Safe Clone (avoid duplicate)
    if ($(".main_header .clone_elements").children().length === 0) {
        $(".wishlist_cta, .login_cta, .language_dropdown_cta")
            .clone(true)
            .appendTo(".main_header .clone_elements");
    }

    if ($(".main_header .page_menu_wrapper .primary_header_link").length === 0) {
        $(".primary_header .primary_header_link")
            .clone(true)
            .appendTo(".main_header .page_menu_wrapper");
    }

    if ($(".main_header .page_menu_wrapper .tollfree_numbers").length === 0) {
        $(".primary_header .tollfree_numbers")
            .clone(true)
            .appendTo(".main_header .page_menu_wrapper");
    }

    if ($(".mobile_menu_widget .page_menu_list").length === 0) {
        $(".page_menu_list").clone(true).appendTo(".mobile_menu_widget");
    }

    if (windowWidth < 1199) {
        $("body").addClass("mobile-device");
        $("body").removeClass("desktop-device");
    } else {
        $("body").removeClass("mobile-device");
        $("body").addClass("desktop-device");
    }

    $(".btn-humburger").click(function () {
        $(this).toggleClass("active");
        $(".page_menu").toggleClass("open");
        $(".page_header").toggleClass("menu-open");
        $("html").toggleClass("modal-open");
    });

    $(document).on(
        "click",
        ".page_menu:not(.open) .has-submenu > .nav_link",
        function (e) {
            e.preventDefault();
            $(this).parent().toggleClass("menu-open");
            $(this).parent().siblings("li").removeClass("menu-open");
            $(this).parent().siblings("li").find(".sub_menu").slideToggle();
            $(".menu_container").removeClass("menu-open");
        },
    );

    $(document).on(
        "click",
        ".page_menu.open .has-submenu > .nav_link",
        function (e) {
            e.preventDefault();
            $(this).parent().toggleClass("menu-open");
            $(this).parent().siblings("li").removeClass("menu-open");
            $(this).parent().find(".sub_menu").slideToggle();
            $(this).parent().siblings("li").find(".sub_menu").slideUp();
            $(this)
                .parent()
                .siblings("li")
                .find(".tab-pane")
                .removeClass("menu-open");
            $(this).parent().siblings("li").find(".tab-pane-wrapper").slideUp();
        },
    );

    $(".page_menu:not(.open) .has-megamenu > .nav_link").click(function (e) {
        e.preventDefault();
        $(this).parent().toggleClass("menu-open");
        $(this).parent().siblings("li").removeClass("menu-open");
        var megaMeunHtml = $(this).parent().find(".mega_menu_wrapper").html();
        $(".menu_container").html(megaMeunHtml);
        $(".menu_container").toggleClass("menu-open");
    });

    $(".page_menu.open .has-megamenu > .nav_link").click(function (e) {
        e.preventDefault();
        $(this).parent().toggleClass("menu-open");
        $(this).parent().siblings("li").removeClass("menu-open");
        $(this).parent().find(".mega_menu_wrapper").slideToggle();
    });

    $(document).mouseup(function (e) {
        var page_header = $(".page_header");
        if (!page_header.is(e.target) && page_header.has(e.target).length === 0) {
            $(".page_header li").removeClass("menu-open");
            $(".menu_container").removeClass("menu-open");
        }
    });

    $(document).on("click", ".holiday_packages_nav .nav-link", function () {
        var targetTab = $(this).attr("data-bs-target");
        $(targetTab).addClass("show active");
        $(targetTab).siblings(".tab-pane").removeClass("show active");
    });

    $(document).on("click", ".mobile-tab-toggle", function () {
        var targetTab = $(this).attr("data-bs-target");
        $(targetTab).toggleClass("menu-open");
        $(targetTab).siblings(".tab-pane").removeClass("menu-open");
        $(targetTab).find(".tab-pane-wrapper").slideToggle();
        $(targetTab).siblings(".tab-pane").find(".tab-pane-wrapper").slideUp();
        $(".sub_menu").slideUp();
        $(".has-submenu").removeClass("menu-open");
    });

    $(document).on("click", ".mobile-device .heading", function () {
        $(this).parent().find(".list-group").slideToggle();
        $(this).parent().siblings(".column").find(".list-group").slideUp();
        $(this).parent().toggleClass("menu-open");
        $(this).parent().siblings(".column").removeClass("menu-open");
    });

    $(document).on("click", ".mobile_menu_widget .nav_link", function () {
        $(this).parent().toggleClass("active");
        $(this).parent().siblings("li").removeClass("active");
        var menuHtml = $(this).parent().html();
        var hasChildrenMenu = $(this).parent().find(".children-menu").length;
        $(".menu_container").html(menuHtml);
        if (
            $(".mobile_menu_widget .menu_item.active").length > 0 &&
            hasChildrenMenu > 0
        ) {
            $(".menu_container").addClass("open");
            $("body").addClass("modal-open");
        } else {
            $(".menu_container").removeClass("open");
            $("body").removeClass("modal-open");
        }
    });

    $(".destinationTabHolder span").click(function () {
        $(".destinationTabHolder span").removeClass("active");
        $(this).addClass("active");
    });
});

function changeLanguage(language) {
    var item = $(language).find("a").html();
    $(language).find(".dropdown-item").addClass("active");
    $(language).siblings("li").find(".dropdown-item").removeClass("active");
    $(language).parents(".dropdown").find(".dropdown-toggle").html(item);
}

function toggleFooterMenu(element, menu) {
    $(element).toggleClass("active");
    $(element).parent().siblings("li").find(".nav-link").removeClass("active");
    var menuHtml = $(menu).html();
    $(".footer-tab-content").html(menuHtml);
    $(menu).slideToggle();
    $(element).parent().siblings("li").find(".tab-pane").slideUp();
    if ($(".footer-menu-nav .nav-link.active").length > 0) {
        $(".footer-tab-content").fadeIn();
    } else {
        $(".footer-tab-content").fadeOut();
    }
}

document.addEventListener("DOMContentLoaded", function () {
    var input = document.querySelector(".location-input.holidayPlace");
    var span = document.querySelector(".location-inputmobile.holidayPlace");
    var destinations = [
        "Bali, Indonesia",
        "Manali, Himachal Pradesh",
        "Santorini, Greece",
        "Kyoto, Japan",
        "Paris, France",
        "Andaman",
        "Swiss Alps",
        "New Zealand",
        "Barcelona, Spain",
    ];
    var destIndex = 0;
    var charIndex = 0;
    var isDeleting = false;
    var isPaused = false;

    function typeDestination() {
        if (isPaused) return;

        var currentText = destinations[destIndex];

        if (!isDeleting && charIndex < currentText.length) {
            var partial = currentText.substring(0, charIndex + 1);
            if (input) input.value = partial;
            if (span) span.innerHTML = '<i class="spritelocation"></i>' + partial;
            charIndex++;
            setTimeout(typeDestination, 300);
        } else if (isDeleting && charIndex > 0) {
            var partial = currentText.substring(0, charIndex - 1);
            if (input) input.value = partial;
            if (span) span.innerHTML = '<i class="spritelocation"></i>' + partial;
            charIndex--;
            setTimeout(typeDestination, 200);
        } else {
            isDeleting = !isDeleting;
            if (!isDeleting) {
                destIndex = (destIndex + 1) % destinations.length;
            }
            setTimeout(typeDestination, isDeleting ? 1200 : 500);
        }
    }

    typeDestination();

    if (input) {
        input.addEventListener("focus", function () {
            isPaused = true;
            if (!input.value && span)
                span.innerHTML = '<i class="spritelocation"></i>Holiday Destination';
        });

        input.addEventListener("blur", function () {
            if (!input.value) {
                isPaused = false;
                typeDestination();
            }
        });

        input.addEventListener("click", function () {
            if (destinations.includes(input.value) && span) {
                input.value = "";
                span.innerHTML = '<i class="spritelocation"></i>Holiday Destination';
            }
        });
    }
});
if (window.innerWidth <= 767) {
    $('#holidayPlace').attr('placeholder', 'Searching for destinations');
}