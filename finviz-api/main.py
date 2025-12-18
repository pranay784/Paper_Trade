from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from finvizfinance.quote import finvizfinance
import json

app = FastAPI(title="Finviz Stock API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def clean_value(value):
    if value is None or value == "-" or value == "":
        return None
    if isinstance(value, str):
        value = value.strip()
        if value.endswith("%"):
            try:
                return float(value.replace("%", "").replace(",", ""))
            except ValueError:
                return value
        if value.startswith("$"):
            try:
                return float(value.replace("$", "").replace(",", ""))
            except ValueError:
                return value
        if value.endswith(("B", "M", "K")):
            try:
                multiplier = {"B": 1e9, "M": 1e6, "K": 1e3}.get(value[-1], 1)
                return float(value[:-1].replace(",", "")) * multiplier
            except ValueError:
                return value
        try:
            return float(value.replace(",", ""))
        except ValueError:
            return value
    return value

@app.get("/")
async def root():
    return {"message": "Finviz Stock API", "version": "1.0.0"}

@app.get("/stock/{ticker}")
async def get_stock_details(ticker: str):
    try:
        ticker = ticker.upper().strip()
        stock = finvizfinance(ticker)
        fundament = stock.ticker_fundament()
        description = stock.ticker_description()

        try:
            ratings = stock.ticker_outer_ratings()
            if hasattr(ratings, 'to_dict'):
                ratings_data = ratings.to_dict('records')
            else:
                ratings_data = []
        except Exception:
            ratings_data = []

        cleaned_data = {k: clean_value(v) for k, v in fundament.items()}

        result = {
            "ticker": ticker,
            "company": cleaned_data.get("Company"),
            "sector": cleaned_data.get("Sector"),
            "industry": cleaned_data.get("Industry"),
            "country": cleaned_data.get("Country"),
            "exchange": cleaned_data.get("Exchange"),
            "index": cleaned_data.get("Index"),
            "description": description,
            "valuation": {
                "marketCap": cleaned_data.get("Market Cap"),
                "enterpriseValue": cleaned_data.get("Enterprise Value"),
                "pe": cleaned_data.get("P/E"),
                "forwardPe": cleaned_data.get("Forward P/E"),
                "peg": cleaned_data.get("PEG"),
                "ps": cleaned_data.get("P/S"),
                "pb": cleaned_data.get("P/B"),
                "pc": cleaned_data.get("P/C"),
                "pfcf": cleaned_data.get("P/FCF"),
                "evEbitda": cleaned_data.get("EV/EBITDA"),
                "evSales": cleaned_data.get("EV/Sales"),
            },
            "financials": {
                "eps": cleaned_data.get("EPS (ttm)"),
                "epsNextY": cleaned_data.get("EPS next Y"),
                "epsNextQ": cleaned_data.get("EPS next Q"),
                "epsThisY": cleaned_data.get("EPS this Y"),
                "epsNextYPercent": cleaned_data.get("EPS next Y Percentage"),
                "epsNext5Y": cleaned_data.get("EPS next 5Y"),
                "epsPast5Y": cleaned_data.get("EPS past 3/5Y"),
                "sales": cleaned_data.get("Sales"),
                "income": cleaned_data.get("Income"),
                "grossMargin": cleaned_data.get("Gross Margin"),
                "operMargin": cleaned_data.get("Oper. Margin"),
                "profitMargin": cleaned_data.get("Profit Margin"),
                "roa": cleaned_data.get("ROA"),
                "roe": cleaned_data.get("ROE"),
                "roic": cleaned_data.get("ROIC"),
                "currentRatio": cleaned_data.get("Current Ratio"),
                "quickRatio": cleaned_data.get("Quick Ratio"),
                "debtEq": cleaned_data.get("Debt/Eq"),
                "ltDebtEq": cleaned_data.get("LT Debt/Eq"),
            },
            "ownership": {
                "insiderOwn": cleaned_data.get("Insider Own"),
                "insiderTrans": cleaned_data.get("Insider Trans"),
                "instOwn": cleaned_data.get("Inst Own"),
                "instTrans": cleaned_data.get("Inst Trans"),
                "sharesOutstand": cleaned_data.get("Shs Outstand"),
                "sharesFloat": cleaned_data.get("Shs Float"),
                "shortFloat": cleaned_data.get("Short Float"),
                "shortRatio": cleaned_data.get("Short Ratio"),
                "shortInterest": cleaned_data.get("Short Interest"),
            },
            "performance": {
                "perfWeek": cleaned_data.get("Perf Week"),
                "perfMonth": cleaned_data.get("Perf Month"),
                "perfQuarter": cleaned_data.get("Perf Quarter"),
                "perfHalfY": cleaned_data.get("Perf Half Y"),
                "perfYear": cleaned_data.get("Perf Year"),
                "perfYtd": cleaned_data.get("Perf YTD"),
                "perf3Y": cleaned_data.get("Perf 3Y"),
                "perf5Y": cleaned_data.get("Perf 5Y"),
                "perf10Y": cleaned_data.get("Perf 10Y"),
            },
            "technical": {
                "beta": cleaned_data.get("Beta"),
                "atr": cleaned_data.get("ATR (14)"),
                "volatilityW": cleaned_data.get("Volatility W"),
                "volatilityM": cleaned_data.get("Volatility M"),
                "sma20": cleaned_data.get("SMA20"),
                "sma50": cleaned_data.get("SMA50"),
                "sma200": cleaned_data.get("SMA200"),
                "rsi": cleaned_data.get("RSI (14)"),
                "relVolume": cleaned_data.get("Rel Volume"),
                "avgVolume": cleaned_data.get("Avg Volume"),
                "volume": cleaned_data.get("Volume"),
            },
            "price": {
                "price": cleaned_data.get("Price"),
                "prevClose": cleaned_data.get("Prev Close"),
                "change": cleaned_data.get("Change"),
                "high52w": cleaned_data.get("52W High"),
                "low52w": cleaned_data.get("52W Low"),
                "targetPrice": cleaned_data.get("Target Price"),
            },
            "dividend": {
                "dividendTtm": cleaned_data.get("Dividend TTM"),
                "dividendEst": cleaned_data.get("Dividend Est."),
                "dividendExDate": cleaned_data.get("Dividend Ex-Date"),
                "payout": cleaned_data.get("Payout"),
                "dividendGrowth": cleaned_data.get("Dividend Gr. 3/5Y"),
            },
            "analyst": {
                "recommendation": cleaned_data.get("Recom"),
                "targetPrice": cleaned_data.get("Target Price"),
                "ratings": ratings_data[:10] if ratings_data else [],
            },
            "other": {
                "employees": cleaned_data.get("Employees"),
                "ipo": cleaned_data.get("IPO"),
                "earnings": cleaned_data.get("Earnings"),
                "optionShort": cleaned_data.get("Option/Short"),
                "bookSh": cleaned_data.get("Book/sh"),
                "cashSh": cleaned_data.get("Cash/sh"),
            },
            "raw": cleaned_data,
        }

        return result

    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Could not fetch data for ticker {ticker}: {str(e)}")

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
