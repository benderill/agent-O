"""Step-by-step GP posterior (Matern 5/2) for a handful of tests.

Run:  python3 gp_posterior.py
Edit the TESTS / X_STAR / LENGTHSCALE / NOISE_SD block to try your own numbers.
Inputs are on the log axis: u = ln(1 + water_ml) / ln(31).
"""
import numpy as np

# ---- settings ---------------------------------------------------------
TESTS_U = [0.2, 0.5, 0.9]      # test positions on the u axis (0..1)
TESTS_Y = [10.0, 4.0, 20.0]    # measured values (e.g. delta E)
X_STAR = 0.6                   # where we want the prediction
LENGTHSCALE = 0.25
NOISE_SD = 0.0                 # measurement noise sd, in y units
JITTER = 1e-4
KERNEL = "m52"                 # "m52" or "rbf"
# -----------------------------------------------------------------------


def water_to_u(w):
    return np.log1p(w) / np.log(31.0)


def kernel(r, l, kind=KERNEL):
    r = np.abs(r)
    if kind == "rbf":
        return np.exp(-0.5 * (r / l) ** 2)
    a = np.sqrt(5.0) * r / l
    return (1.0 + a + a * a / 3.0) * np.exp(-a)


def posterior(u, y, x_star, l=LENGTHSCALE, noise_sd=NOISE_SD, verbose=True):
    u = np.asarray(u, float)
    y = np.asarray(y, float)
    n = len(u)
    show = print if verbose else (lambda *a, **k: None)
    np.set_printoptions(precision=3, suppress=True)

    # Step 1: standardize
    ym, s = y.mean(), y.std()              # population std
    yh = (y - ym) / s
    show(f"Step 1  mean={ym:.3f}  s={s:.3f}  standardized y = {yh}")

    # Step 2: K (positions only) + noise + jitter on the diagonal
    K = kernel(u[:, None] - u[None, :], l)
    K += ((noise_sd / s) ** 2 + JITTER) * np.eye(n)
    show("Step 2  K =\n", K)

    # Step 3: similarity of x* to each test
    ks = kernel(x_star - u, l)
    show("Step 3  k* =", ks)

    # Step 4: Cholesky  K = L L^T
    L = np.linalg.cholesky(K)
    show("Step 4  L =\n", L)

    # Step 5: weights from K w = k*  (two triangular solves, no inverse)
    z = np.linalg.solve(L, ks)             # forward:  L z = k*
    w = np.linalg.solve(L.T, z)            # backward: L^T w = z
    show("Step 5  z =", z, "\n        weights w =", w)

    # Step 6/7: posterior mean and variance (standardized units)
    mh = w @ yh
    vh = max(1.0 - ks @ w, 1e-9)           # prior variance k(x*,x*) = 1
    show(f"Step 6  mean_hat = sum(w*y_hat) = {mh:.3f}")
    show(f"Step 7  var_hat = 1 - k*.w = {vh:.3f}")

    # Step 8: back to original units
    mu, sd = ym + s * mh, s * np.sqrt(vh)
    show(f"Step 8  mu = {mu:.3f}   sd = {sd:.3f}   ->  Normal({mu:.2f}, {sd:.2f}^2)")
    return mu, sd, w


if __name__ == "__main__":
    posterior(TESTS_U, TESTS_Y, X_STAR)

    # Adding a 4th test: K gains one row/column, everything else is redone.
    print("\n--- add a test at u=0.7, y=6 and recompute ---")
    posterior(TESTS_U + [0.7], TESTS_Y + [6.0], X_STAR)
