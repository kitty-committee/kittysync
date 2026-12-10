<script lang="ts">
    import screenshot from "#lib/assets/screenshot.png";
    import { resolve } from "$app/paths";
</script>

<svelte:head>
    <title>KittySync - collaborate on documents</title>
    <meta
        name="description"
        content="Write together in real time, see who’s present, and bring polls, voting, rich-text formatting, and AI-assisted formatting into your documents." />
</svelte:head>

<header class="site-header">
    <div class="header-inner">
        <a class="brand" href={resolve("/")}>KittySync</a>
        <nav aria-label="Account">
            <a class="login-link" href={resolve("/app/login")}>Log in</a>
            <a class="signup-link" href={resolve("/app/signup")}>Sign up</a>
        </nav>
    </div>
</header>

<main>
    <section class="hero" aria-labelledby="hero-title">
        <div class="hero-copy">
            <p class="eyebrow">Collaborate in one shared space</p>
            <h1 id="hero-title">Make good ideas better, together.</h1>
            <p class="intro">
                Write in real time, see who’s present, and add polls and voting right inside your documents. Use
                rich-text formatting and AI-assisted formatting to shape your work as you go.
            </p>
            <a class="signup-link primary-cta" href={resolve("/app/signup")}> Create your account </a>
        </div>

        <figure class="product-preview">
            <div class="preview-frame">
                <img
                    src={screenshot}
                    alt="A KittySync document with two collaborators present, rich-text formatting tools, and an embedded voting poll" />
            </div>
            <figcaption>A shared document with formatting tools, live presence, and a poll.</figcaption>
        </figure>
    </section>
</main>

<style>
    .site-header {
        border-bottom: 1px solid var(--surface0);
    }

    .header-inner {
        width: min(1160px, calc(100% - 3rem));
        min-height: 76px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
    }

    .brand {
        color: var(--text);
        font-size: 1.25rem;
        font-weight: 750;
        letter-spacing: -0.04em;
        text-decoration: none;
    }

    .site-header nav {
        position: static;
        z-index: auto;
        top: auto;
        display: flex;
        align-items: center;
        gap: 1.35rem;
        border: 0;
        background: transparent;
    }

    .login-link {
        color: var(--text);
        font-weight: 600;
        text-decoration: none;
    }

    .signup-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 46px;
        padding: 0.7rem 1.1rem;
        border: 1px solid transparent;
        border-radius: 0.65rem;
        background: var(--blue);
        color: var(--crust);
        font-weight: 700;
        text-decoration: none;
        transition:
            background-color 150ms ease,
            transform 150ms ease;
    }

    .signup-link:hover {
        background: var(--mauve);
        transform: translateY(-1px);
    }

    a:focus-visible {
        outline: 3px solid var(--peach);
        outline-offset: 4px;
        border-radius: 0.25rem;
    }

    .hero {
        box-sizing: border-box;
        width: min(1160px, calc(100% - 3rem));
        min-height: calc(100vh - 77px);
        margin: 0 auto;
        padding: clamp(2rem, 5vh, 4rem) 0;
        display: grid;
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
        align-items: center;
        gap: clamp(2.5rem, 7vw, 6rem);
    }

    .hero-copy {
        max-width: 490px;
    }

    .eyebrow {
        margin: 0 0 1.15rem;
        color: var(--green);
        font-size: 0.85rem;
        font-weight: 750;
        letter-spacing: 0.12em;
        text-transform: uppercase;
    }

    h1 {
        margin: 0;
        color: var(--text);
        font-size: clamp(2.8rem, 5.2vw, 4.65rem);
        font-weight: 750;
        letter-spacing: -0.065em;
        line-height: 1.03;
    }

    .intro {
        max-width: 440px;
        margin: 1.5rem 0 2rem;
        color: var(--subtext0);
        font-size: clamp(1.05rem, 1.5vw, 1.2rem);
        line-height: 1.75;
    }

    .primary-cta {
        min-height: 52px;
        padding-inline: 1.4rem;
    }

    .product-preview {
        width: min(100%, 520px);
        overflow: visible;
        justify-self: end;
        margin: 0;
    }

    .preview-frame {
        padding: clamp(0.35rem, 1vw, 0.65rem);
        overflow: hidden;
        border: 1px solid var(--surface1);
        border-radius: 1rem;
        background: var(--base);
        box-shadow: 0 24px 70px rgb(0 0 0 / 22%);
    }

    .preview-frame img {
        display: block;
        width: auto;
        height: auto;
        max-width: 100%;
        max-height: 48vh;
        margin-inline: auto;
        border-radius: 0.55rem;
    }

    figcaption {
        margin-top: 0.85rem;
        color: var(--subtext0);
        font-size: 0.9rem;
        text-align: center;
    }

    @media (max-width: 760px) {
        .hero {
            min-height: auto;
            grid-template-columns: minmax(0, 1fr);
            gap: 3rem;
            padding: 4rem 0 3rem;
        }

        .hero-copy {
            max-width: 580px;
        }

        .product-preview {
            width: min(100%, 560px);
            justify-self: center;
        }

        .preview-frame img {
            width: 100%;
            max-height: none;
        }
    }

    @media (max-width: 480px) {
        .header-inner,
        .hero {
            width: calc(100% - 2rem);
        }

        .site-header nav {
            gap: 0.85rem;
        }

        .site-header .signup-link {
            min-height: 42px;
            padding-inline: 0.8rem;
        }

        .hero {
            padding-top: 3rem;
        }
    }
</style>
