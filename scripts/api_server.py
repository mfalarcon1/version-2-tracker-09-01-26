"""
FastAPI Server for Stock Data Service

This server exposes yfinance data through a REST API that can be consumed
by the Next.js frontend application.

Usage:
    python scripts/api_server.py

The server will run on http://localhost:8000
"""

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
import logging

from stock_data_service import (
    StockDataService,
    InvalidTickerError,
    NetworkError,
    NoDataError,
    StockDataError
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="Stock Data API",
    description="API for fetching historical stock data using yfinance",
    version="1.0.0"
)

# Add CORS middleware to allow requests from Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize stock data service
stock_service = StockDataService()


@app.get("/")
async def root():
    """Health check endpoint."""
    return {"status": "ok", "message": "Stock Data API is running"}


@app.get("/api/historical/{ticker}")
async def get_historical_data(
    ticker: str,
    period: str = Query(default="1y", description="Time period: 1d, 5d, 1mo, 3mo, 6mo, 1y, 2y, 5y, 10y, ytd, max"),
    interval: str = Query(default="1d", description="Data interval: 1m, 5m, 15m, 30m, 60m, 1h, 1d, 5d, 1wk, 1mo")
):
    """
    Get historical stock data for a given ticker.
    
    Returns OHLCV data (Open, High, Low, Close, Volume) for the specified period.
    """
    try:
        logger.info(f"Fetching historical data for {ticker} (period={period}, interval={interval})")
        
        df = stock_service.get_historical_data(
            ticker=ticker,
            period=period,
            interval=interval,
            raise_on_error=True
        )
        
        if df is None or df.empty:
            raise HTTPException(status_code=404, detail=f"No data found for {ticker}")
        
        # Convert DataFrame to list of dictionaries for JSON response
        # Format dates as ISO strings
        data = []
        for _, row in df.iterrows():
            data.append({
                "date": row['Date'].strftime('%Y-%m-%d'),
                "open": float(row['Open']),
                "high": float(row['High']),
                "low": float(row['Low']),
                "close": float(row['Close']),
                "volume": int(row['Volume'])
            })
        
        return {
            "symbol": ticker.upper(),
            "period": period,
            "interval": interval,
            "count": len(data),
            "prices": data
        }
        
    except InvalidTickerError as e:
        logger.warning(f"Invalid ticker: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except NetworkError as e:
        logger.error(f"Network error: {e}")
        raise HTTPException(status_code=503, detail=str(e))
    except NoDataError as e:
        logger.warning(f"No data: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        logger.error(f"Validation error: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@app.get("/api/quote/{ticker}")
async def get_latest_quote(ticker: str):
    """
    Get the latest price quote for a stock.
    
    Returns current price, change, and change percentage.
    """
    try:
        quote = stock_service.get_latest_price(ticker)
        
        if quote is None:
            raise HTTPException(status_code=404, detail=f"No quote found for {ticker}")
        
        return quote
        
    except Exception as e:
        logger.error(f"Error fetching quote for {ticker}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/batch")
async def get_batch_historical(
    symbols: str = Query(..., description="Comma-separated list of ticker symbols"),
    period: str = Query(default="1y", description="Time period"),
    interval: str = Query(default="1d", description="Data interval")
):
    """
    Get historical data for multiple stocks.
    
    Symbols should be comma-separated (e.g., "AAPL,GOOGL,TSLA").
    """
    try:
        ticker_list = [s.strip().upper() for s in symbols.split(",")]
        
        if len(ticker_list) > 10:
            raise HTTPException(status_code=400, detail="Maximum 10 symbols allowed per request")
        
        results = {}
        for ticker in ticker_list:
            try:
                df = stock_service.get_historical_data(
                    ticker=ticker,
                    period=period,
                    interval=interval,
                    raise_on_error=False
                )
                
                if df is not None and not df.empty:
                    data = []
                    for _, row in df.iterrows():
                        data.append({
                            "date": row['Date'].strftime('%Y-%m-%d'),
                            "open": float(row['Open']),
                            "high": float(row['High']),
                            "low": float(row['Low']),
                            "close": float(row['Close']),
                            "volume": int(row['Volume'])
                        })
                    results[ticker] = {
                        "count": len(data),
                        "prices": data
                    }
                else:
                    results[ticker] = None
                    
            except Exception as e:
                logger.error(f"Error fetching {ticker}: {e}")
                results[ticker] = None
        
        return {
            "period": period,
            "interval": interval,
            "data": results
        }
        
    except Exception as e:
        logger.error(f"Batch fetch error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    
    print("=" * 60)
    print("Starting Stock Data API Server")
    print("=" * 60)
    print()
    print("Endpoints:")
    print("  GET /                           - Health check")
    print("  GET /api/historical/{ticker}    - Get historical data")
    print("  GET /api/quote/{ticker}         - Get latest quote")
    print("  GET /api/batch?symbols=A,B,C    - Get multiple stocks")
    print()
    print("Server running at: http://localhost:8000")
    print("API docs at: http://localhost:8000/docs")
    print("=" * 60)
    
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
