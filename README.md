# Tribute Sirena

**The website of an all-day restaurant bar in Piraeus, with real-time 3D scenes, a searchable menu and table booking, built with Next.js, React and TypeScript.** I moved the restaurant's website to its own server, then redesigned it and developed the new version around the restaurant's new name. It was launched eight days after the handover.

<p align="center">
  <img src="docs/images/trident.webp" width="100%" alt="A trident in gold and blue between the words Tribute and Sirena, with lightning from its points, on a dark background">
</p>

**[Visit tribute.gr](https://tribute.gr)** or **[open the case study on iliaspisanos.com](https://iliaspisanos.com/projects/tribute/)**, with a recording and an interactive preview

[Functions](#functions) · [My contribution](#my-contribution) · [Architecture](#architecture-releases-without-downtime) · [Code sample in TypeScript](#code-sample)

<table>
  <tr><th align="left" scope="row">Role</th><td>Full Stack Developer &amp; Technical Lead</td></tr>
  <tr><th align="left" scope="row">Year</th><td>2026</td></tr>
  <tr><th align="left" scope="row">Client</th><td>Tribute Sirena, all-day restaurant bar in Piraeus</td></tr>
  <tr><th align="left" scope="row">Built with</th><td>Next.js, React, TypeScript, Tailwind CSS, GSAP, Three.js, Docker, Nginx, Linux, GitHub Actions, Cloudflare</td></tr>
  <tr><th align="left" scope="row">Languages</th><td>Greek, English</td></tr>
  <tr><th align="left" scope="row">Status</th><td><b>Live</b>, with ongoing maintenance</td></tr>
</table>

> [!NOTE]
> This repository is a case study with a separate [code sample in TypeScript](code-sample). The source code of the website is not included, because the website was developed for a client. The code in `code-sample` was written for this repository, is not part of the website and contains no code from it. The original website of the restaurant was designed and developed by another agency and is not shown here.

## The project

The restaurant already had a website in two languages. It had to remain online during the move to a new server and the change of the restaurant's name. I began with a technical audit, without any change to the website, and its findings defined the work plan.

The restaurant had changed its concept, so I redesigned the website from scratch: deep blue and gold, a classical serif that is equally readable in Greek, thin lines and **one strong visual element on each page**. The imagery draws on Greek mythology, while the texts give practical information.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/trireme.webp" width="100%" alt="Real-time 3D warship with sails and oars on a dark sea, with moonlight on the water">
      <p><b>The venue.</b> A trireme sails in the moonlight, and the camera moves around it while the visitor scrolls.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/medallion.webp" width="100%" alt="A golden medallion with a mermaid beside the name of the restaurant">
      <p><b>The homepage.</b> After the trident, a gold medallion turns towards the pointer.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/menu.webp" width="100%" alt="First screen of the menu page: a nautilus shell in 3D beside the title, the menus Brunch, Lunch and Drinks, the search field and the categories">
      <p><b>The menu.</b> A shell beside the title, then three menus, a search field and the categories.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/compass.webp" width="100%" alt="Contact page with a rotating golden compass">
      <p><b>The contact page.</b> A compass, the address, the opening hours and the booking form.</p>
    </td>
  </tr>
</table>

<sub>3D models: "Roman Trireme" by Daniel S (CC BY 4.0) and "Nautilus Shell (sectioned)" by University of Dundee Museum Collections (CC BY-NC-SA 4.0), both adapted. The links are in the [credits](#credits).</sub>

## Functions

| Function | What it offers |
|---|---|
| 3D scenes | A trident, a trireme, a medallion, a shell and a compass respond to scrolling, mouse and touch |
| Searchable menu | Three menus with photographs, 149 dishes and drinks, categories that stay visible and a search that ignores accents |
| Table booking | A choice between dining and drinks, then the date, the number of guests and the time. The restaurant confirms every request itself |
| Two languages | Every page is available in Greek and English, including the error page |
| Redirects | Visitors and search engines that open a removed page are directed to an existing one |

<p align="center">
  <img src="docs/images/phone-home.webp" width="24%" alt="Homepage on a phone, with the logo and the buttons for booking and for the menu">
  <img src="docs/images/phone-menu.webp" width="24%" alt="Menu page on a phone, with the menus Brunch, Lunch and Drinks">
  <img src="docs/images/phone-venue.webp" width="24%" alt="Page about the bar, the dining room and the lounge on a phone">
  <img src="docs/images/phone-contact.webp" width="24%" alt="Contact page with the compass on a phone">
</p>

## My contribution

I led the project technically, reviewed every version before its release and approved the launch.

| Part of the website | What I developed | Technical implementation |
|---|---|---|
| Design | A new visual direction for the whole website | One strong visual element on each page. The menu, the booking form and the 3D scenes are also designed for touch |
| 3D scenes | Five interactive scenes that adapt to the device | A shared system checks the capabilities of the device, loads each scene as it approaches the screen and stops rendering it when it leaves |
| Menu | The menu and its search, in two languages | Dishes, prices and photographs come from a single file, so each change is made once and appears in both languages |
| Booking | The form and the protection against double requests | Validation in the browser and on the server. A request that is submitted twice reaches the restaurant once |
| Photographs | Fast loading of the dishes and the venue | The main images are prepared before a new version is published, and each release renews only the images that have changed |
| Migration | The move of the website, with a rollback plan | The return to a previous version was tested on a private copy before the move |
| Content standard | Only confirmed information is published | The texts of the earlier concept were replaced |

## Architecture: releases without downtime

```mermaid
flowchart TD
    code["Code<br>every change, reviewed"] --> checks["Automatic checks<br>one build for every version"]
    checks --> fresh["New version<br>prepared and tested<br>with real pages"]
    fresh -->|"check passed"| web["Web server<br>directs visitors to<br>the tested version"]
    current["Current version<br>stays online meanwhile"] --> web
    web --> cdn["CDN<br>receives every request first"]
    cdn --> visitor["Visitor<br>no interruption"]
```

A new version starts next to the one that is already online, prepares its images and is tested with real pages. Only then does it become available to visitors. If the check fails, the new version is not published and the current one continues to answer. **A possible fault is therefore found before the version is published.**

## 3D scenes that adapt to the device

```mermaid
flowchart TD
    near["A scene approaches<br>the screen"] --> wish{"Reduced motion<br>or data saving?"}
    wish -->|yes| still["Still picture<br>of the same scene"]
    wish -->|no| able{"Is the device<br>capable?"}
    able -->|no| still
    able -->|yes| live["3D scene<br>in real time"]
    live -->|"leaves the screen"| stop["Rendering stops"]
```

All the scenes are rendered in the browser in real time. The menu and the booking form work without them, so nobody needs a strong device to reserve a table.

## Results

| Result | What was measured |
|---|---|
| 8 days | from the handover to the launch of the new website |
| 149 | dishes and drinks, searchable in two languages |
| 11 | pages without errors in the automated accessibility checks |

## A decision and its cost

Each 3D scene also exists as a still picture. This means additional work for every scene and for every change to it. In return, the website shows the same composition on every device, and visitors who have switched off motion or want to save data lose nothing that they need.

## Code sample

[![Code sample](https://github.com/IliasPis/tribute-sirena-showcase/actions/workflows/code-sample.yml/badge.svg)](https://github.com/IliasPis/tribute-sirena-showcase/actions/workflows/code-sample.yml)

The folder [`code-sample`](code-sample) contains TypeScript for three moments in which a website can disappoint a guest: **a 3D scene that slows down the page, a search that finds nothing because of an accent, and a booking that arrives twice or not at all.** It has 36 tests, no dependencies at runtime, and invented dishes and bookings.

| Topic | Code | Tests |
|---|---|---|
| A 3D scene or a still picture | [`quality.ts`](code-sample/src/scenes/quality.ts) | [`quality.test.ts`](code-sample/test/quality.test.ts) |
| Loading, playing and removing a scene, for any order of events | [`director.ts`](code-sample/src/scenes/director.ts) | [`director.test.ts`](code-sample/test/director.test.ts) |
| A menu search for two languages that marks its matches | [`search.ts`](code-sample/src/menu/search.ts) | [`menu.test.ts`](code-sample/test/menu.test.ts) |
| A booking that reaches the restaurant exactly once | [`submission.ts`](code-sample/src/booking/submission.ts), [`desk.ts`](code-sample/src/booking/desk.ts) | [`booking.test.ts`](code-sample/test/booking.test.ts) |

```bash
cd code-sample
npm ci
npm test
npm run demo
```

The [documentation of the sample](code-sample/README.md) explains the structure, the decisions and the limits.

## Credits

- **Original website:** designed and developed by another web agency
- **3D model** ["Roman Trireme"](https://sketchfab.com/3d-models/52a2b7e0b4754911ad1f5b85d598c746) by Daniel S, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adapted
- **3D model** ["Nautilus Shell (sectioned)"](https://sketchfab.com/3d-models/7c9e391fbd5043e6bc1a044b9fb76905) by University of Dundee Museum Collections, used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), adapted
- **Logo, visual identity and photographs:** their respective owners

Text © 2026 Ilias Pisanos. The website, its name, its logo and its pictures belong to their respective owners. The code sample has [its own licence](code-sample/LICENSE).
